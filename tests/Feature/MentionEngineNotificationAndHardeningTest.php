<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Note;
use App\Models\NoteComment;
use App\Models\Notification;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkReport;
use App\Services\MentionService;
use App\Services\NotificationService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MentionEngineNotificationAndHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected User $alice;
    protected User $bob;
    protected User $eve;
    protected Project $projectA;
    protected ProjectRole $devRole;

    protected function setUp(): void
    {
        parent::setUp();

        // 1. Users
        $this->alice = User::factory()->create(['name' => 'Alice Admin', 'email' => 'alice@tuntas.test']);
        $this->bob = User::factory()->create(['name' => 'Bob Developer', 'email' => 'bob@tuntas.test']);
        $this->eve = User::factory()->create(['name' => 'Eve Outsider', 'email' => 'eve@tuntas.test']);

        // 2. Project A
        $this->projectA = Project::create([
            'user_id' => $this->alice->id,
            'title' => 'Project Alpha',
            'status' => 'in_progress',
        ]);
        ProjectRole::ensureBuiltinRolesForProject($this->projectA);

        $this->devRole = ProjectRole::create([
            'project_id' => $this->projectA->id,
            'name' => 'Developer',
            'slug' => 'developer',
            'color' => '#3B82F6',
            'permissions' => ['*'],
        ]);

        // Memberships
        ProjectMember::create([
            'project_id' => $this->projectA->id,
            'user_id' => $this->alice->id,
            'role' => 'owner',
            'joined_at' => now(),
        ]);
        ProjectMember::create([
            'project_id' => $this->projectA->id,
            'user_id' => $this->bob->id,
            'role_id' => $this->devRole->id,
            'role' => 'member',
            'joined_at' => now(),
        ]);
    }

    /**
     * 1. IDOR Protection: forModel endpoint checks authorization on the target resource.
     */
    public function test_mention_for_model_idor_protection_rejects_unauthorized_user()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Confidential Roadmap',
            'content' => 'Hey @bob@tuntas.test check this roadmap.',
            'status' => 'published',
            'version' => 1,
        ]);

        $mentionService = app(MentionService::class);
        $mentionService->processMentions(
            $this->alice,
            $note,
            $note->content,
            'note',
            $note->id,
            $note->title,
            $this->projectA->id
        );

        // Eve (outsider) tries to inspect mentions on private note -> 403 Forbidden
        $responseEve = $this->actingAs($this->eve, 'sanctum')
            ->getJson("/api/v1/mentions?mentionable_type=note&mentionable_id={$note->id}");
        $responseEve->assertStatus(403)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Akses ditolak.');

        // Alice (member/owner) can inspect mentions -> 200 OK
        $responseAlice = $this->actingAs($this->alice, 'sanctum')
            ->getJson("/api/v1/mentions?mentionable_type=note&mentionable_id={$note->id}");
        $responseAlice->assertStatus(200)
            ->assertJsonPath('success', true);
        $this->assertCount(1, $responseAlice->json('data'));
    }

    /**
     * 2. IDOR Protection: forModel rejects unauthorized access for Task, WorkReport, and NoteComment.
     */
    public function test_mention_for_model_protects_tasks_reports_and_comments()
    {
        // Private Task
        $task = Task::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Core Security Patch',
            'status' => 'todo',
        ]);
        $this->actingAs($this->eve, 'sanctum')
            ->getJson("/api/v1/mentions?mentionable_type=task&mentionable_id={$task->id}")
            ->assertStatus(403);

        // Private WorkReport
        $report = WorkReport::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Security Audit Report',
            'content' => 'Audit findings.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);
        $this->actingAs($this->eve, 'sanctum')
            ->getJson("/api/v1/mentions?mentionable_type=report&mentionable_id={$report->id}")
            ->assertStatus(403);

        // Private NoteComment
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Private Note',
            'content' => 'Content',
            'status' => 'published',
            'version' => 1,
        ]);
        $comment = NoteComment::create([
            'note_id' => $note->id,
            'user_id' => $this->alice->id,
            'content' => 'Internal comment',
        ]);
        $this->actingAs($this->eve, 'sanctum')
            ->getJson("/api/v1/mentions?mentionable_type=comment&mentionable_id={$comment->id}")
            ->assertStatus(403);

        // Non-existent model returns 404
        $this->actingAs($this->alice, 'sanctum')
            ->getJson("/api/v1/mentions?mentionable_type=note&mentionable_id=999999")
            ->assertStatus(404);
    }

    /**
     * 3. mentions/me endpoint returns both direct user mentions and role mentions for active roles.
     */
    public function test_my_mentions_includes_direct_and_role_mentions_for_active_roles()
    {
        $note = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Sprint Announcement',
            'content' => 'Calling all @role:developer to check backlog.',
            'status' => 'published',
            'version' => 1,
        ]);

        $mentionService = app(MentionService::class);
        $mentionService->processMentions(
            $this->alice,
            $note,
            $note->content,
            'note',
            $note->id,
            $note->title,
            $this->projectA->id
        );

        // Bob is an active member with role developer in projectA
        $responseBob = $this->actingAs($this->bob, 'sanctum')->getJson('/api/v1/mentions/me');
        $responseBob->assertStatus(200);
        $this->assertCount(1, $responseBob->json('data'));
        $this->assertEquals($this->devRole->id, $responseBob->json('data.0.mentioned_role_id'));

        // Eve is not in projectA/devRole, so mentions/me is empty
        $responseEve = $this->actingAs($this->eve, 'sanctum')->getJson('/api/v1/mentions/me');
        $responseEve->assertStatus(200);
        $this->assertCount(0, $responseEve->json('data'));
    }

    /**
     * 4. Workspace mention isolation: cannot mention strangers with whom author has no shared project.
     */
    public function test_workspace_mention_isolation_prevents_mentioning_strangers()
    {
        $workspaceNote = Note::create([
            'user_id' => $this->alice->id,
            'project_id' => null, // workspace note
            'title' => 'Global Note',
            'content' => "Trying to mention stranger @{$this->eve->email}",
            'status' => 'published',
            'version' => 1,
        ]);

        $mentionService = app(MentionService::class);
        $mentionService->processMentions(
            $this->alice,
            $workspaceNote,
            $workspaceNote->content,
            'note',
            $workspaceNote->id,
            $workspaceNote->title,
            null
        );

        // Eve was NOT mentioned because Eve shares no project with Alice
        $this->assertDatabaseMissing('mentions', [
            'mentioned_user_id' => $this->eve->id,
            'mentionable_id' => $workspaceNote->id,
        ]);
    }

    /**
     * 5. Workspace autocomplete only returns users who share an active project with caller.
     */
    public function test_workspace_autocomplete_only_returns_shared_members_or_self()
    {
        $response = $this->actingAs($this->alice, 'sanctum')
            ->getJson('/api/v1/mentions/autocomplete?q=');

        $response->assertStatus(200);
        $userNames = collect($response->json('data.users'))->pluck('name');

        // Alice and Bob share Project A
        $this->assertTrue($userNames->contains('Alice Admin'));
        $this->assertTrue($userNames->contains('Bob Developer'));

        // Eve has no shared project with Alice
        $this->assertFalse($userNames->contains('Eve Outsider'));
    }

    /**
     * 6. Atomic notification idempotency with database constraint prevents duplicate delivery.
     */
    public function test_atomic_notification_idempotency_prevents_duplicate_delivery()
    {
        $notificationService = app(NotificationService::class);
        $key = 'test.atomic.idempotency.unique.key';

        // 1st attempt: Creates notification
        $notif1 = $notificationService->createIdempotent(
            userId: $this->bob->id,
            title: 'Test Notification 1',
            message: 'First delivery attempt',
            type: 'task_assigned',
            idempotencyKey: $key
        );
        $this->assertNotNull($notif1);

        // 2nd attempt with exact same key: Gracefully suppressed (returns null)
        $notif2 = $notificationService->createIdempotent(
            userId: $this->bob->id,
            title: 'Test Notification 2',
            message: 'Duplicate delivery attempt',
            type: 'task_assigned',
            idempotencyKey: $key
        );
        $this->assertNull($notif2);

        // Only 1 record in database
        $this->assertEquals(1, Notification::where('user_id', $this->bob->id)->where('idempotency_key', $key)->count());
    }

    /**
     * 7. Notification ownership protection: user cannot read or delete another user's notifications.
     */
    public function test_notification_ownership_protection()
    {
        $notif = Notification::create([
            'user_id' => $this->alice->id,
            'title' => 'Confidential Notification',
            'message' => 'For Alice only',
            'type' => 'system',
            'is_read' => false,
            'is_archived' => false,
        ]);

        // Eve attempts to mark Alice's notification as read -> 403
        $this->actingAs($this->eve, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notif->id}/read")
            ->assertStatus(403);

        // Eve attempts to archive Alice's notification -> 403
        $this->actingAs($this->eve, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notif->id}/archive")
            ->assertStatus(403);

        // Eve attempts to delete Alice's notification -> 403
        $this->actingAs($this->eve, 'sanctum')
            ->deleteJson("/api/v1/notifications/{$notif->id}")
            ->assertStatus(403);
    }

    /**
     * 8. Public notification store restricts creation to authenticated user only.
     */
    public function test_user_cannot_create_notification_for_another_user()
    {
        $res = $this->actingAs($this->eve, 'sanctum')->postJson('/api/v1/notifications', [
            'user_id' => $this->alice->id, // Eve tries to inject Alice's ID
            'title' => 'Spoofed Notification',
            'message' => 'Attacker payload',
            'type' => 'system',
        ]);

        $res->assertStatus(201);
        // The created notification belongs to Eve, NOT Alice!
        $this->assertEquals($this->eve->id, $res->json('data.user_id'));
        $this->assertDatabaseMissing('notifications', [
            'user_id' => $this->alice->id,
            'title' => 'Spoofed Notification',
        ]);
    }

    /**
     * 9. Activity log cross-project isolation: outsider cannot view project activity.
     */
    public function test_activity_log_cross_project_isolation()
    {
        AuditLog::create([
            'user_id' => $this->alice->id,
            'actor_id' => $this->alice->id,
            'action' => 'project.created',
            'auditable_type' => Project::class,
            'auditable_id' => (string) $this->projectA->id,
            'project_id' => $this->projectA->id,
            'payload' => ['title' => 'Project Alpha'],
        ]);

        // Eve tries to fetch activity for Project A -> 403 Forbidden
        $this->actingAs($this->eve, 'sanctum')
            ->getJson("/api/v1/activity?project_id={$this->projectA->id}")
            ->assertStatus(403);

        // Alice (member/owner) can view -> 200 OK
        $this->actingAs($this->alice, 'sanctum')
            ->getJson("/api/v1/activity?project_id={$this->projectA->id}")
            ->assertStatus(200);
    }

    /**
     * 10. Health check endpoint security in production.
     */
    public function test_health_check_endpoint_masks_internal_diagnostics_in_production()
    {
        config(['app.env' => 'production']);

        $res = $this->getJson('/api/v1/health');
        // In unit/feature testing without running background daemon, health reports degraded (503)
        $this->assertContains($res->status(), [200, 503]);
        $res->assertJsonStructure(['status', 'health', 'timestamp', 'services'])
            ->assertJsonMissing(['details']); // Internal details hidden from anonymous public in production
    }
}
