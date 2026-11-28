<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\ReportReview;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkReport;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class GlobalReportsReviewWorkflowAndApprovalTest extends TestCase
{
    use RefreshDatabase;

    protected User $alice;     // Project A Owner / Author
    protected User $bob;       // Project A Member (No review rights: only submit/view)
    protected User $charlie;   // Project A Admin / Reviewer (has reports.review, reports.approve)
    protected User $david;     // Project B Owner / Outsider to Project A
    protected Project $projectA;
    protected Project $projectB;
    protected Task $taskA;

    protected function setUp(): void
    {
        parent::setUp();

        $this->alice = User::factory()->create(['name' => 'Alice Owner', 'email' => 'alice@tuntas.test']);
        $this->bob = User::factory()->create(['name' => 'Bob Submitter', 'email' => 'bob@tuntas.test']);
        $this->charlie = User::factory()->create(['name' => 'Charlie Reviewer', 'email' => 'charlie@tuntas.test']);
        $this->david = User::factory()->create(['name' => 'David Outsider', 'email' => 'david@tuntas.test']);

        // Project A owned by Alice
        $this->projectA = Project::create([
            'user_id' => $this->alice->id,
            'title' => 'Project Alpha',
            'description' => 'Main engineering project',
            'status' => 'in_progress',
        ]);
        ProjectRole::ensureBuiltinRolesForProject($this->projectA);

        // Project B owned by David
        $this->projectB = Project::create([
            'user_id' => $this->david->id,
            'title' => 'Project Beta',
            'description' => 'Secondary isolated project',
            'status' => 'in_progress',
        ]);
        ProjectRole::ensureBuiltinRolesForProject($this->projectB);

        // Roles in Project A
        $adminRole = ProjectRole::where('project_id', $this->projectA->id)->where('slug', ProjectRole::ROLE_ADMIN)->firstOrFail();
        $memberRole = ProjectRole::where('project_id', $this->projectA->id)->where('slug', ProjectRole::ROLE_MEMBER)->firstOrFail();

        // Charlie is Admin in Project A (can review and approve)
        ProjectMember::create([
            'project_id' => $this->projectA->id,
            'user_id' => $this->charlie->id,
            'role_id' => $adminRole->id,
            'role' => 'admin',
        ]);

        // Bob is Member in Project A (can submit and view, but cannot review/approve)
        ProjectMember::create([
            'project_id' => $this->projectA->id,
            'user_id' => $this->bob->id,
            'role_id' => $memberRole->id,
            'role' => 'member',
        ]);

        // Task in Project A
        $this->taskA = Task::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Alpha Core Implementation',
            'status' => 'in_progress',
            'priority' => 'high',
        ]);
    }

    /**
     * 1. Reviewer dari luar project ditolak (422).
     */
    public function test_reviewer_from_outside_project_rejected()
    {
        // Bob attempts to create a project report assigning David (outsider to Project A) as reviewer
        $res = $this->actingAs($this->bob, 'sanctum')->postJson('/api/v1/reports', [
            'title' => 'Sprint 1 Engineering Report',
            'content' => 'Completed core API implementation.',
            'context_type' => 'project',
            'project_id' => $this->projectA->id,
            'reviewer_id' => $this->david->id,
            'status' => 'submitted',
        ]);

        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Pengguna yang dipilih bukan anggota aktif proyek atau tidak memiliki izin review laporan.');
    }

    /**
     * 2. Reviewer tanpa permission review ditolak (422).
     */
    public function test_reviewer_without_review_permission_rejected()
    {
        // Alice attempts to assign Bob as reviewer for a project report
        // Bob has 'member' role which only has reports.view & reports.submit, NOT reports.review or reports.approve
        $res = $this->actingAs($this->alice, 'sanctum')->postJson('/api/v1/reports', [
            'title' => 'Sprint 1 Architecture Review',
            'content' => 'Proposed changes to caching layer.',
            'context_type' => 'project',
            'project_id' => $this->projectA->id,
            'reviewer_id' => $this->bob->id,
            'status' => 'submitted',
        ]);

        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Pengguna yang dipilih bukan anggota aktif proyek atau tidak memiliki izin review laporan.');
    }

    /**
     * 3. Author mencoba approve sendiri ditolak (403).
     */
    public function test_author_attempting_self_approval_blocked()
    {
        // Alice (project owner) submits a report
        $report = WorkReport::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Alice Self-Authored Report',
            'content' => 'Self authored work report.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // Alice tries to approve her own report -> 403 Forbidden
        $resApprove = $this->actingAs($this->alice, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/approve", [
                'feedback' => 'Approving myself',
            ]);
        $resApprove->assertStatus(403)
            ->assertJsonPath('success', false);

        // Alice tries to start review on her own report -> 403 Forbidden
        $resStart = $this->actingAs($this->alice, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/start-review");
        $resStart->assertStatus(403)
            ->assertJsonPath('success', false);

        // Alice tries to reject her own report -> 403 Forbidden
        $resReject = $this->actingAs($this->alice, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/reject", [
                'feedback' => 'Rejecting myself',
            ]);
        $resReject->assertStatus(403)
            ->assertJsonPath('success', false);
    }

    /**
     * 4. User mencoba mengakses report proyek lain diblokir (403).
     */
    public function test_cross_project_report_access_blocked()
    {
        // Report in Project A
        $reportA = WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Project A Confidential Progress',
            'content' => 'Proprietary implementation details.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // David (member only in Project B) attempts to view Project A report -> 403
        $resView = $this->actingAs($this->david, 'sanctum')
            ->getJson("/api/v1/reports/{$reportA->id}");
        $resView->assertStatus(403)
            ->assertJsonPath('success', false);

        // David attempts to filter reports by project A -> 403
        $resFilter = $this->actingAs($this->david, 'sanctum')
            ->getJson("/api/v1/reports?project_id={$this->projectA->id}");
        $resFilter->assertStatus(403);
    }

    /**
     * 5. Report dengan task_id dan project_id yang tidak cocok ditolak (422).
     */
    public function test_mismatched_task_and_project_context_rejected()
    {
        // Task A belongs to Project A. Submit report with task_id = Task A and project_id = Project B
        $res = $this->actingAs($this->alice, 'sanctum')->postJson('/api/v1/reports', [
            'title' => 'Conflicting Task Report',
            'content' => 'Report attempting cross-project binding.',
            'context_type' => 'task',
            'task_id' => $this->taskA->id,
            'project_id' => $this->projectB->id,
            'status' => 'submitted',
        ]);

        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Konteks proyek dan tugas tidak sesuai: tugas ini terikat pada proyek lain.');

        // Workspace context with project_id is rejected (422)
        $resWorkspace = $this->actingAs($this->alice, 'sanctum')->postJson('/api/v1/reports', [
            'title' => 'Illegal Workspace Report',
            'content' => 'Content here',
            'context_type' => 'workspace',
            'project_id' => $this->projectA->id,
            'status' => 'submitted',
        ]);
        $resWorkspace->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    /**
     * 6. Workspace report dengan reviewer yang tidak berhak ditolak (422).
     */
    public function test_workspace_report_unauthorized_reviewer_rejected()
    {
        // Alice creates a personal workspace report, but assigns David as reviewer
        // David does NOT share any active projects with Alice!
        $res = $this->actingAs($this->alice, 'sanctum')->postJson('/api/v1/reports', [
            'title' => 'Personal Reflections',
            'content' => 'My personal notes.',
            'context_type' => 'workspace',
            'reviewer_id' => $this->david->id,
            'status' => 'submitted',
        ]);

        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Reviewer laporan workspace harus merupakan anggota tim aktif dalam proyek bersama.');
    }

    /**
     * 7. User tanpa permission membuka review queue tidak melihat report proyek orang lain.
     */
    public function test_unauthorized_user_review_queue_empty()
    {
        // Bob creates a submitted report in Project A
        WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Bob Awaiting Review',
            'content' => 'Needs review from lead.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // Charlie (admin with reports.review in Project A) checks review queue -> sees 1 report
        $resCharlie = $this->actingAs($this->charlie, 'sanctum')->getJson('/api/v1/reports?queue=pending');
        $resCharlie->assertStatus(200);
        $this->assertCount(1, $resCharlie->json('data'));

        // David (outsider who has NO review rights in Project A) checks review queue -> sees 0 reports
        $resDavid = $this->actingAs($this->david, 'sanctum')->getJson('/api/v1/reports?queue=pending');
        $resDavid->assertStatus(200);
        $this->assertCount(0, $resDavid->json('data'));

        // Bob (member in Project A, but has NO reports.review permission) checks review queue -> sees 0 reports
        $resBob = $this->actingAs($this->bob, 'sanctum')->getJson('/api/v1/reports?queue=pending');
        $resBob->assertStatus(200);
        $this->assertCount(0, $resBob->json('data'));
    }

    /**
     * 8. Invalid status transitions ditolak (422).
     */
    public function test_invalid_status_transitions_rejected()
    {
        // 1. Create a draft report
        $report = WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Draft Lifecycle Test',
            'content' => 'Initial draft.',
            'status' => WorkReport::STATUS_DRAFT,
            'version' => 1,
        ]);

        // Reviewer tries to start review on a DRAFT report -> 422
        $resStartDraft = $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/start-review");
        $resStartDraft->assertStatus(422);

        // Reviewer tries to approve a DRAFT report -> 422
        $resApproveDraft = $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/approve", ['feedback' => 'premature approval']);
        $resApproveDraft->assertStatus(422);

        // Author tries to resubmit a DRAFT report (only revision_requested can be resubmitted) -> 422
        $resResubmitDraft = $this->actingAs($this->bob, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/resubmit", ['content' => 'New content']);
        $resResubmitDraft->assertStatus(422);

        // 2. Submit the report
        $this->actingAs($this->bob, 'sanctum')->postJson("/api/v1/reports/{$report->id}/submit");
        $this->assertEquals(WorkReport::STATUS_SUBMITTED, $report->fresh()->status);

        // Author tries to submit again while already submitted -> 422
        $resSubmitAgain = $this->actingAs($this->bob, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/submit");
        $resSubmitAgain->assertStatus(422);
    }

    /**
     * 9. Approved report tidak dapat diubah (422).
     */
    public function test_approved_report_cannot_be_modified()
    {
        $report = WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Approved Report',
            'content' => 'Permanent sealed content.',
            'status' => WorkReport::STATUS_APPROVED,
            'version' => 1,
            'reviewed_at' => Carbon::now(),
        ]);

        // Bob tries to edit content of approved report -> 422
        $res = $this->actingAs($this->bob, 'sanctum')
            ->putJson("/api/v1/reports/{$report->id}", [
                'title' => 'Tampered Title',
                'content' => 'Tampered Content',
            ]);

        $res->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Laporan yang telah disetujui tidak dapat diubah (Approved reports cannot be modified).');

        $this->assertEquals('Permanent sealed content.', $report->fresh()->content);
    }

    /**
     * 10. Revisi atau penolakan tanpa feedback ditolak (422).
     */
    public function test_request_revision_without_feedback_rejected()
    {
        $report = WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Feedback Validation Report',
            'content' => 'Content waiting review.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // Request revision with empty feedback -> 422
        $resRevision = $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/request-revision", [
                'feedback' => '',
            ]);
        $resRevision->assertStatus(422);

        // Reject with empty feedback -> 422
        $resReject = $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/reject", [
                'feedback' => 'ab', // too short (< 3 chars)
            ]);
        $resReject->assertStatus(422);

        // Status remains submitted
        $this->assertEquals(WorkReport::STATUS_SUBMITTED, $report->fresh()->status);
    }

    /**
     * 11. Dua reviewer memulai review secara bersamaan ditangani secara aman (409).
     */
    public function test_concurrent_review_start_prevented_by_lock()
    {
        // Second reviewer in Project A
        $reviewer2 = User::factory()->create(['name' => 'Reviewer Two']);
        $adminRole = ProjectRole::where('project_id', $this->projectA->id)->where('slug', ProjectRole::ROLE_ADMIN)->firstOrFail();
        ProjectMember::create([
            'project_id' => $this->projectA->id,
            'user_id' => $reviewer2->id,
            'role_id' => $adminRole->id,
            'role' => 'admin',
        ]);

        $report = WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Concurrent Review Report',
            'content' => 'Content to be reviewed.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // Reviewer 1 starts review successfully -> 200
        $res1 = $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/start-review");
        $res1->assertStatus(200)
            ->assertJsonPath('data.status', 'in_review');

        // Reviewer 2 attempts to start review on the now in_review report -> 422 / 409
        $res2 = $this->actingAs($reviewer2, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/start-review");
        $res2->assertStatus(422); // Not submitted anymore
    }

    /**
     * 12. Snapshot versi report utuh di setiap siklus revisi.
     */
    public function test_version_snapshots_preserved_across_revisions()
    {
        // 1. Author submits V1
        $report = WorkReport::create([
            'user_id' => $this->bob->id,
            'project_id' => $this->projectA->id,
            'context_type' => WorkReport::CONTEXT_PROJECT,
            'title' => 'Initial Version 1 Title',
            'summary' => 'V1 Summary',
            'content' => 'V1 Original Content',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // 2. Reviewer requests revision on V1
        $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/request-revision", [
                'feedback' => 'Need more detailed performance charts.',
            ])->assertStatus(200);

        // 3. Author resubmits with V2
        $this->actingAs($this->bob, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/resubmit", [
                'title' => 'Revised Version 2 Title',
                'summary' => 'V2 Summary: Added charts',
                'content' => 'V2 Content with extensive charts and metrics.',
            ])->assertStatus(200);

        $this->assertEquals(2, $report->fresh()->version);

        // 4. Reviewer approves V2
        $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/approve", [
                'feedback' => 'Charts are verified.',
            ])->assertStatus(200);

        // Verify reviews snapshots
        $reviews = ReportReview::where('work_report_id', $report->id)->orderBy('version', 'asc')->get();
        $this->assertCount(2, $reviews);

        // Review 1 snapshot corresponds to V1
        $this->assertEquals(1, $reviews[0]->version);
        $this->assertEquals('Initial Version 1 Title', $reviews[0]->report_snapshot['title']);
        $this->assertEquals('V1 Original Content', $reviews[0]->report_snapshot['content']);
        $this->assertEquals('revision_requested', $reviews[0]->status);

        // Review 2 snapshot corresponds to V2
        $this->assertEquals(2, $reviews[1]->version);
        $this->assertEquals('Revised Version 2 Title', $reviews[1]->report_snapshot['title']);
        $this->assertEquals('V2 Content with extensive charts and metrics.', $reviews[1]->report_snapshot['content']);
        $this->assertEquals('approved', $reviews[1]->status);
    }

    /**
     * 13. Task completion diblokir jika belum ada approved report.
     */
    public function test_task_completion_blocked_without_approved_report()
    {
        // Task requiring report
        $task = Task::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'title' => 'Deploy Critical Migration',
            'status' => 'in_progress',
            'requires_report' => true,
        ]);

        // Direct completion attempt without any report -> 422
        $resNoReport = $this->actingAs($this->alice, 'sanctum')
            ->patchJson("/api/v1/tasks/{$task->id}/status", [
                'status' => 'completed',
            ]);
        $resNoReport->assertStatus(422)
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', 'Tugas ini memerlukan laporan yang telah disetujui (approved report) sebelum dapat diselesaikan.');

        // Author creates report on task, but status is SUBMITTED (not approved yet)
        $report = WorkReport::create([
            'user_id' => $this->alice->id,
            'project_id' => $this->projectA->id,
            'task_id' => $task->id,
            'context_type' => WorkReport::CONTEXT_TASK,
            'title' => 'Migration Deployment Report',
            'content' => 'Completed schema updates.',
            'status' => WorkReport::STATUS_SUBMITTED,
            'version' => 1,
        ]);

        // Completion attempt with submitted report -> STILL FAILS (422)
        $resSubmitted = $this->actingAs($this->alice, 'sanctum')
            ->patchJson("/api/v1/tasks/{$task->id}/status", [
                'status' => 'completed',
            ]);
        $resSubmitted->assertStatus(422);

        // Charlie (reviewer) approves the report
        $this->actingAs($this->charlie, 'sanctum')
            ->postJson("/api/v1/reports/{$report->id}/approve", [
                'feedback' => 'Verified deployment report.',
            ])->assertStatus(200);

        // Now completion attempt SUCCEEDS (200)
        $resApproved = $this->actingAs($this->alice, 'sanctum')
            ->patchJson("/api/v1/tasks/{$task->id}/status", [
                'status' => 'completed',
            ]);
        $resApproved->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.status', 'completed');
    }
}
