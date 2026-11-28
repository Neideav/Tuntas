<?php

namespace Tests\Feature;

use App\Models\Note;
use App\Models\NoteAttachment;
use App\Models\NoteComment;
use App\Models\NoteVersion;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class NotesModuleAndCollaborativeEditingTest extends TestCase
{
    use RefreshDatabase;

    protected User $alice;
    protected User $bob;
    protected User $charlie;
    protected Project $projectA;
    protected Project $projectB;
    protected Task $taskA;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Storage::fake('public');

        $this->alice = User::factory()->create(['name' => 'Alice Admin', 'email' => 'alice@tuntas.test']);
        $this->bob = User::factory()->create(['name' => 'Bob Member', 'email' => 'bob@tuntas.test']);
        $this->charlie = User::factory()->create(['name' => 'Charlie Outsider', 'email' => 'charlie@tuntas.test']);

        // Project A owned by Alice
        $this->projectA = Project::create([
            'user_id' => $this->alice->id,
            'title' => 'Alpha Project',
            'description' => 'First Project',
        ]);
        ProjectRole::ensureBuiltinRolesForProject($this->projectA);

        // Project B owned by Charlie
        $this->projectB = Project::create([
            'user_id' => $this->charlie->id,
            'title' => 'Beta Project',
            'description' => 'Second Project',
        ]);
        ProjectRole::ensureBuiltinRolesForProject($this->projectB);

        // Add Bob to Project A as Member
        $memberRole = ProjectRole::where('project_id', $this->projectA->id)->where('slug', 'member')->firstOrFail();
        ProjectMember::create([
            'project_id' => $this->projectA->id,
            'user_id' => $this->bob->id,
            'role_id' => $memberRole->id,
            'role' => 'member',
        ]);

        // Task A in Project A
        $this->taskA = Task::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Alpha Task 1',
            'status' => 'todo',
            'priority' => 'medium',
        ]);
    }

    /**
     * 1. Private note cannot be viewed by other users (returns 403 or omitted from index).
     */
    public function test_private_note_cannot_be_viewed_by_other_users()
    {
        // Bob creates a private project note in Project A
        $note = Note::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => 'project',
            'context_id' => $this->projectA->id,
            'title' => 'Bob Private Journal',
            'content' => 'My private thoughts in project A',
            'visibility' => Note::VISIBILITY_PRIVATE,
            'status' => Note::STATUS_PUBLISHED,
            'version' => 1,
        ]);

        // Alice (project owner) CANNOT view Bob's private note (403)
        $resAlice = $this->actingAs($this->alice)->getJson("/api/v1/notes/{$note->id}");
        $resAlice->assertStatus(403);

        // Charlie (outsider) CANNOT view it (403)
        $resCharlie = $this->actingAs($this->charlie)->getJson("/api/v1/notes/{$note->id}");
        $resCharlie->assertStatus(403);

        // Bob himself CAN view it (200)
        $resBob = $this->actingAs($this->bob)->getJson("/api/v1/notes/{$note->id}");
        $resBob->assertStatus(200)
            ->assertJsonPath('data.title', 'Bob Private Journal');

        // It is omitted from Alice's notes index
        $indexRes = $this->actingAs($this->alice)->getJson("/api/v1/notes?project_id={$this->projectA->id}");
        $indexRes->assertStatus(200);
        $ids = collect($indexRes->json('data'))->pluck('id')->all();
        $this->assertNotContains($note->id, $ids);
    }

    /**
     * 2. Team note visible only to authorized project members or workspace teammates.
     */
    public function test_team_note_visible_only_to_authorized_project_members_or_teammates()
    {
        // Alice creates a team note in Project A
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'context_type' => 'project',
            'context_id' => $this->projectA->id,
            'title' => 'Project A Architecture',
            'content' => 'System architecture notes',
            'visibility' => Note::VISIBILITY_TEAM,
            'status' => Note::STATUS_PUBLISHED,
            'version' => 1,
        ]);

        // Bob (member of Project A) can view it
        $this->actingAs($this->bob)->getJson("/api/v1/notes/{$note->id}")
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Project A Architecture');

        // Charlie (outsider) cannot view it
        $this->actingAs($this->charlie)->getJson("/api/v1/notes/{$note->id}")
            ->assertStatus(403);
    }

    /**
     * 3. Cross-project note access blocked.
     */
    public function test_cross_project_note_access_blocked()
    {
        // Charlie creates a note in Project B
        $noteB = Note::create([
            'user_id' => $this->charlie->id,
            'project_id' => $this->projectB->id,
            'context_type' => 'project',
            'context_id' => $this->projectB->id,
            'title' => 'Secret Project B Blueprint',
            'content' => 'Confidential beta info',
            'visibility' => Note::VISIBILITY_TEAM,
            'status' => Note::STATUS_PUBLISHED,
            'version' => 1,
        ]);

        // Bob (member only in Project A) cannot view Project B's note
        $this->actingAs($this->bob)->getJson("/api/v1/notes/{$noteB->id}")
            ->assertStatus(403);

        // Bob cannot update it
        $this->actingAs($this->bob)->putJson("/api/v1/notes/{$noteB->id}", [
            'title' => 'Tampered Title',
            'content' => 'Tampered Content',
        ])->assertStatus(403);
    }

    /**
     * 4. Cross-task note access blocked.
     */
    public function test_cross_task_note_access_blocked()
    {
        // Task in Project B (Charlie's project)
        $taskB = Task::create([
            'user_id' => $this->charlie->id,
            'project_id' => $this->projectB->id,
            'title' => 'Secret Task B',
            'status' => 'todo',
            'priority' => 'high',
        ]);

        // Note bound to Task B
        $noteTaskB = Note::create([
            'user_id' => $this->charlie->id,
            'project_id' => $this->projectB->id,
            'task_id' => $taskB->id,
            'context_type' => 'task',
            'context_id' => $taskB->id,
            'title' => 'Task B Notes',
            'content' => 'Private task guidelines',
            'visibility' => Note::VISIBILITY_TEAM,
            'version' => 1,
        ]);

        // Bob cannot view or edit task note from Project B
        $this->actingAs($this->bob)->getJson("/api/v1/notes/{$noteTaskB->id}")
            ->assertStatus(403);
    }

    /**
     * 5. Invalid context combinations rejected (HTTP 422).
     */
    public function test_invalid_context_combinations_rejected_with_422()
    {
        // Workspace note with project_id -> 422
        $res1 = $this->actingAs($this->alice)->postJson('/api/v1/notes', [
            'title' => 'Illegal Workspace Note',
            'content' => 'Testing',
            'context_type' => 'workspace',
            'project_id' => $this->projectA->id,
        ]);
        $res1->assertStatus(422)
            ->assertJsonPath('success', false);

        // Project note without project_id -> 422
        $res2 = $this->actingAs($this->alice)->postJson('/api/v1/notes', [
            'title' => 'Illegal Project Note',
            'content' => 'Testing',
            'context_type' => 'project',
        ]);
        $res2->assertStatus(422)
            ->assertJsonPath('success', false);

        // Project note with task_id -> 422
        $res3 = $this->actingAs($this->alice)->postJson('/api/v1/notes', [
            'title' => 'Illegal Project Note with Task',
            'content' => 'Testing',
            'context_type' => 'project',
            'project_id' => $this->projectA->id,
            'task_id' => $this->taskA->id,
        ]);
        $res3->assertStatus(422)
            ->assertJsonPath('success', false);

        // Task note with conflicting project_id -> 422
        $res4 = $this->actingAs($this->alice)->postJson('/api/v1/notes', [
            'title' => 'Conflicting Task Project Note',
            'content' => 'Testing',
            'context_type' => 'task',
            'task_id' => $this->taskA->id, // task belongs to project A
            'project_id' => $this->projectB->id, // trying to link to project B
        ]);
        $res4->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    /**
     * 6. Unauthorized attachment download blocked (HTTP 403).
     */
    public function test_unauthorized_attachment_download_blocked_with_403()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'context_type' => 'project',
            'context_id' => $this->projectA->id,
            'title' => 'Project A Documents',
            'content' => 'Attached file below',
            'visibility' => Note::VISIBILITY_TEAM,
            'version' => 1,
        ]);

        // Upload attachment as Alice
        $fakePdf = UploadedFile::fake()->create('contract.pdf', 100, 'application/pdf');
        $uploadRes = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note->id}/attachments", [
            'file' => $fakePdf,
        ]);
        $uploadRes->assertStatus(201);
        $attachmentId = $uploadRes->json('data.id');

        // Charlie (outsider) cannot download attachment (403)
        $downloadResCharlie = $this->actingAs($this->charlie)->getJson("/api/v1/notes/{$note->id}/attachments/{$attachmentId}/download");
        $downloadResCharlie->assertStatus(403);

        // Bob (authorized member) can download
        $downloadResBob = $this->actingAs($this->bob)->get("/api/v1/notes/{$note->id}/attachments/{$attachmentId}/download");
        $downloadResBob->assertStatus(200);
    }

    /**
     * 7. Invalid MIME upload rejected (HTTP 422).
     */
    public function test_invalid_mime_upload_rejected_with_422()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'context_type' => 'project',
            'context_id' => $this->projectA->id,
            'title' => 'Upload Security Test',
            'content' => 'Testing attachments',
            'version' => 1,
        ]);

        // Upload forbidden executable file
        $fakeExe = UploadedFile::fake()->create('malicious.exe', 50, 'application/x-msdownload');
        $res = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note->id}/attachments", [
            'file' => $fakeExe,
        ]);
        $res->assertStatus(422);

        // Upload valid png file
        $fakeImage = UploadedFile::fake()->create('diagram.png', 100, 'image/png');
        $resValid = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note->id}/attachments", [
            'file' => $fakeImage,
        ]);
        $resValid->assertStatus(201)
            ->assertJsonPath('data.file_name', 'diagram.png');
    }

    /**
     * 8. Parent comment from different note rejected (HTTP 422).
     */
    public function test_parent_comment_from_different_note_rejected_with_422()
    {
        $note1 = Note::create([
            'user_id' => $this->alice->id,
            'title' => 'Note 1',
            'content' => 'First note',
        ]);

        $note2 = Note::create([
            'user_id' => $this->alice->id,
            'title' => 'Note 2',
            'content' => 'Second note',
        ]);

        // Comment on Note 1
        $comment1 = NoteComment::create([
            'note_id' => $note1->id,
            'user_id' => $this->alice->id,
            'content' => 'Comment on Note 1',
        ]);

        // Attempt to create a reply on Note 2 with parent_id pointing to Note 1's comment -> 422
        $res = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note2->id}/comments", [
            'content' => 'Cross-note malicious parent comment',
            'parent_id' => $comment1->id,
        ]);

        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Parent komentar tidak valid atau bukan milik catatan ini.');
    }

    /**
     * 9. Concurrent autosave triggers HTTP 409 Conflict without duplicate version creation.
     */
    public function test_concurrent_autosave_triggers_409_conflict_without_duplicate_version()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'context_type' => 'project',
            'context_id' => $this->projectA->id,
            'visibility' => Note::VISIBILITY_TEAM,
            'title' => 'Collaborative Spec',
            'content' => 'Base version',
            'version' => 1,
        ]);

        NoteVersion::create([
            'note_id' => $note->id,
            'user_id' => $this->alice->id,
            'version' => 1,
            'title' => 'Collaborative Spec',
            'content' => 'Base version',
        ]);

        // First user updates note to version 2
        $res1 = $this->actingAs($this->alice)->putJson("/api/v1/notes/{$note->id}", [
            'title' => 'Alice Update',
            'content' => 'Content changed by Alice',
            'version' => 1,
        ]);
        $res1->assertStatus(200)
            ->assertJsonPath('data.version', 2);

        // Second user sends stale update with version: 1 -> 409 Conflict
        $res2 = $this->actingAs($this->bob)->putJson("/api/v1/notes/{$note->id}", [
            'title' => 'Bob Stale Update',
            'content' => 'Content changed by Bob',
            'version' => 1,
        ]);
        $res2->assertStatus(409)
            ->assertJsonPath('conflict', true)
            ->assertJsonPath('server_version', 2);

        // Verify version history has no duplicates
        $versions = NoteVersion::where('note_id', $note->id)->pluck('version')->all();
        $this->assertEquals([1, 2], $versions);
        $this->assertCount(2, $versions);
    }

    /**
     * 10. Restore version creates new version snapshot with monotonic increment.
     */
    public function test_restore_version_creates_new_snapshot_with_monotonic_increment()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'title' => 'Version 1 Title',
            'content' => 'Version 1 Content',
            'version' => 1,
        ]);

        $v1 = NoteVersion::create([
            'note_id' => $note->id,
            'user_id' => $this->alice->id,
            'version' => 1,
            'title' => 'Version 1 Title',
            'content' => 'Version 1 Content',
        ]);

        // Update to V2
        $this->actingAs($this->alice)->putJson("/api/v1/notes/{$note->id}", [
            'title' => 'Version 2 Title',
            'content' => 'Version 2 Content',
            'version' => 1,
        ]);

        $this->assertEquals(2, $note->fresh()->version);

        // Restore back to V1
        $res = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note->id}/restore/{$v1->id}");
        $res->assertStatus(200);

        $fresh = $note->fresh();
        // Version must be monotonically incremented to 3
        $this->assertEquals(3, $fresh->version);
        $this->assertEquals('Version 1 Title', $fresh->title);
        $this->assertEquals('Version 1 Content', $fresh->content);

        // Snapshot for version 3 must exist
        $this->assertDatabaseHas('note_versions', [
            'note_id' => $note->id,
            'version' => 3,
            'title' => 'Version 1 Title',
            'content' => 'Version 1 Content',
        ]);
    }

    /**
     * 11. Convert note to task twice rejected (HTTP 422).
     */
    public function test_convert_note_to_task_twice_rejected_with_422()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Task Conversion Candidate',
            'content' => 'Features to implement',
            'version' => 1,
        ]);

        // 1st conversion -> success (201)
        $res1 = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note->id}/convert-to-task");
        $res1->assertStatus(201)
            ->assertJsonPath('success', true);

        $taskId = $res1->json('data.task.id');
        $this->assertNotNull($taskId);
        $this->assertEquals($taskId, $note->fresh()->task_id);

        // 2nd conversion -> rejected (422)
        $res2 = $this->actingAs($this->alice)->postJson("/api/v1/notes/{$note->id}/convert-to-task");
        $res2->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Catatan ini sudah pernah dikonversi menjadi tugas.');
    }

    /**
     * 12. Search and summary reflect visibility.
     */
    public function test_search_and_summary_reflect_visibility()
    {
        // Alice creates 1 public workspace note
        Note::create([
            'user_id' => $this->alice->id,
            'title' => 'Public Workspace Note',
            'content' => 'Accessible to all',
            'visibility' => Note::VISIBILITY_PUBLIC,
            'status' => Note::STATUS_PUBLISHED,
            'is_pinned' => true,
        ]);

        // Alice creates 1 private note
        Note::create([
            'user_id' => $this->alice->id,
            'title' => 'Alice Private Diary',
            'content' => 'My secret thoughts',
            'visibility' => Note::VISIBILITY_PRIVATE,
            'status' => Note::STATUS_PUBLISHED,
        ]);

        // Charlie fetches summary stats and notes list
        $summaryRes = $this->actingAs($this->charlie)->getJson('/api/v1/notes/summary');
        $summaryRes->assertStatus(200);

        // Charlie should only see 1 note in stats (the public one), NOT Alice's private note
        $this->assertEquals(1, $summaryRes->json('data.total_notes'));
        $this->assertEquals(1, $summaryRes->json('data.pinned_notes'));

        // Search for "Private" by Charlie should return 0 results
        $searchRes = $this->actingAs($this->charlie)->getJson('/api/v1/notes?search=Private');
        $searchRes->assertStatus(200);
        $this->assertCount(0, $searchRes->json('data'));
    }
}
