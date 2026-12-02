<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Note;
use App\Models\Project;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\Task;
use App\Models\User;
use App\Models\WorkReport;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ComprehensiveAuditRegressionTest extends TestCase
{
    use RefreshDatabase;

    private function createProjectWithMember(User $owner, User $member, string $roleSlug = ProjectRole::ROLE_MEMBER): Project
    {
        $project = Project::create([
            'user_id' => $owner->id,
            'title' => 'Audit Project ' . uniqid(),
            'status' => 'in_progress',
            'priority' => 'medium',
            'health' => 'on_track',
            'progress' => 0,
        ]);

        $roles = ProjectRole::ensureBuiltinRolesForProject($project);
        $ownerRole = $roles[ProjectRole::ROLE_OWNER];
        $memberRole = $roles[$roleSlug];

        ProjectMember::create([
            'project_id' => $project->id,
            'user_id' => $owner->id,
            'role_id' => $ownerRole->id,
            'role' => ProjectRole::ROLE_OWNER,
            'joined_at' => now(),
        ]);

        ProjectMember::create([
            'project_id' => $project->id,
            'user_id' => $member->id,
            'role_id' => $memberRole->id,
            'role' => $roleSlug,
            'joined_at' => now(),
        ]);

        return $project;
    }

    public function test_notes_draft_isolation_removed_member_and_color_validation(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $viewer = User::factory()->create();

        $project = $this->createProjectWithMember($owner, $member, ProjectRole::ROLE_MEMBER);
        $roles = ProjectRole::where('project_id', $project->id)->get()->keyBy('slug');
        ProjectMember::create([
            'project_id' => $project->id,
            'user_id' => $viewer->id,
            'role_id' => $roles[ProjectRole::ROLE_VIEWER]->id,
            'role' => ProjectRole::ROLE_VIEWER,
            'joined_at' => now(),
        ]);

        // Invalid hex color is rejected
        $badColor = $this->actingAs($owner)->postJson('/api/v1/notes', [
            'title' => 'Bad Color Note',
            'content' => 'Body',
            'color' => 'javascript:alert(1)',
        ]);
        $badColor->assertStatus(422);

        // Uppercase hex color is normalized to lowercase
        $goodColor = $this->actingAs($member)->postJson('/api/v1/notes', [
            'title' => 'Member Draft Note',
            'content' => 'Secret draft body',
            'context_type' => 'project',
            'project_id' => $project->id,
            'status' => 'draft',
            'visibility' => 'team',
            'color' => '#FFF3CD',
        ]);
        $goodColor->assertStatus(201);
        $this->assertEquals('#fff3cd', $goodColor->json('data.color'));
        $draftId = $goodColor->json('data.id');

        // Project owner CANNOT see member's unpublished draft
        $this->actingAs($owner)->getJson("/api/v1/notes/{$draftId}")->assertStatus(403);
        $ownerList = $this->actingAs($owner)->getJson('/api/v1/notes')->assertOk();
        $this->assertNotContains($draftId, collect($ownerList->json('data'))->pluck('id')->all());

        // Viewer CANNOT convert note to task (requires notes.update, not just notes.view)
        $publishedRes = $this->actingAs($owner)->postJson('/api/v1/notes', [
            'title' => 'Team Spec',
            'content' => 'Spec body',
            'context_type' => 'project',
            'project_id' => $project->id,
            'status' => 'published',
            'visibility' => 'team',
        ])->assertStatus(201);
        $publishedId = $publishedRes->json('data.id');

        $this->actingAs($viewer)->postJson("/api/v1/notes/{$publishedId}/convert-to-task")->assertStatus(403);

        // Private project note authored by member becomes inaccessible if member is removed from project
        $privateRes = $this->actingAs($member)->postJson('/api/v1/notes', [
            'title' => 'Member Private Project Note',
            'content' => 'Private content',
            'context_type' => 'project',
            'project_id' => $project->id,
            'status' => 'published',
            'visibility' => 'private',
        ])->assertStatus(201);
        $privateId = $privateRes->json('data.id');

        ProjectMember::where('project_id', $project->id)->where('user_id', $member->id)->delete();
        $this->actingAs($member)->getJson("/api/v1/notes/{$privateId}")->assertStatus(403);
    }

    public function test_notes_pinned_only_and_draft_summary_consistency(): void
    {
        $user = User::factory()->create();

        Note::create([
            'user_id' => $user->id,
            'title' => 'Pinned Published',
            'content' => 'A',
            'status' => 'published',
            'visibility' => 'private',
            'is_pinned' => true,
            'is_archived' => false,
            'color' => '#ffffff',
        ]);

        Note::create([
            'user_id' => $user->id,
            'title' => 'Unpinned Published',
            'content' => 'B',
            'status' => 'published',
            'visibility' => 'private',
            'is_pinned' => false,
            'is_archived' => false,
            'color' => '#ffffff',
        ]);

        Note::create([
            'user_id' => $user->id,
            'title' => 'Draft Note',
            'content' => 'C',
            'status' => 'draft',
            'visibility' => 'private',
            'is_pinned' => false,
            'is_archived' => false,
            'color' => '#ffffff',
        ]);

        $pinnedRes = $this->actingAs($user)->getJson('/api/v1/notes?pinned_only=1')->assertOk();
        $this->assertCount(1, $pinnedRes->json('data'));
        $this->assertEquals('Pinned Published', $pinnedRes->json('data.0.title'));

        $summaryRes = $this->actingAs($user)->getJson('/api/v1/notes/summary')->assertOk();
        $this->assertEquals(1, $summaryRes->json('data.draft_notes'));
    }

    public function test_reports_summary_export_csv_period_validation_and_guards(): void
    {
        $owner = User::factory()->create();
        $member = User::factory()->create();
        $project = $this->createProjectWithMember($owner, $member, ProjectRole::ROLE_MEMBER);

        $task = Task::create([
            'user_id' => $owner->id,
            'project_id' => $project->id,
            'title' => 'Reportable Task',
            'status' => 'in_progress',
            'priority' => 'medium',
        ]);

        // Create and submit a task report
        $res1 = $this->actingAs($member)->postJson('/api/v1/reports', [
            'title' => 'Task Progress 1',
            'content' => 'Completed initial work.',
            'type' => 'task_report',
            'context_type' => 'task',
            'project_id' => $project->id,
            'task_id' => $task->id,
            'status' => 'submitted',
        ])->assertStatus(201);
        $reportId = $res1->json('data.id');

        // Duplicate active task report submission for same task & author is blocked
        $this->actingAs($member)->postJson('/api/v1/reports', [
            'title' => 'Duplicate Task Report',
            'content' => 'Should fail',
            'type' => 'task_report',
            'context_type' => 'task',
            'project_id' => $project->id,
            'task_id' => $task->id,
            'status' => 'submitted',
        ])->assertStatus(422);

        // Author cannot edit or delete submitted report
        $this->actingAs($member)->putJson("/api/v1/reports/{$reportId}", ['title' => 'Edited'])->assertStatus(422);
        $this->actingAs($member)->deleteJson("/api/v1/reports/{$reportId}")->assertStatus(403);

        // Reviewer sees review_queue = 1 in summary and can_review = true in show()
        $summary = $this->actingAs($owner)->getJson('/api/v1/reports/summary')->assertOk();
        $this->assertEquals(1, $summary->json('data.review_queue'));

        $showOwner = $this->actingAs($owner)->getJson("/api/v1/reports/{$reportId}")->assertOk();
        $this->assertTrue($showOwner->json('data.can_review'));
        $this->assertTrue($showOwner->json('data.can_approve'));

        // Date validation rejects end_date < start_date
        $this->actingAs($owner)
            ->getJson('/api/v1/reports?start_date=2026-12-10&end_date=2026-12-01')
            ->assertStatus(422);

        // CSV Export works
        $csvRes = $this->actingAs($owner)->get('/api/v1/reports/export-csv');
        $csvRes->assertOk();
        $this->assertStringContainsString('text/csv', $csvRes->headers->get('Content-Type'));
    }

    public function test_projects_uncategorized_progress_and_member_avatar_sync(): void
    {
        $owner = User::factory()->create(['avatar' => '/storage/avatars/owner.png']);
        $member = User::factory()->create(['avatar' => '/storage/avatars/member.png']);
        $category = Category::create([
            'user_id' => $owner->id,
            'name' => 'Engineering',
            'color' => '#000000',
        ]);

        // Uncategorized project creation works
        $uncatRes = $this->actingAs($owner)->postJson('/api/v1/projects', [
            'title' => 'Uncategorized Project',
            'category_id' => null,
        ])->assertStatus(201);
        $this->assertNull($uncatRes->json('data.category_id'));

        // Categorized project preserves when category is deleted
        $catProjRes = $this->actingAs($owner)->postJson('/api/v1/projects', [
            'title' => 'Categorized Project',
            'category_id' => $category->id,
        ])->assertStatus(201);
        $catProjId = $catProjRes->json('data.id');

        $this->actingAs($owner)->deleteJson("/api/v1/categories/{$category->id}")->assertOk();
        $this->assertDatabaseHas('projects', [
            'id' => $catProjId,
            'category_id' => null,
        ]);

        // Project::updateProgress excludes cancelled tasks
        $project = $this->createProjectWithMember($owner, $member, ProjectRole::ROLE_MEMBER);
        Task::create([
            'user_id' => $owner->id,
            'project_id' => $project->id,
            'title' => 'Done Task',
            'status' => 'completed',
            'priority' => 'medium',
        ]);
        Task::create([
            'user_id' => $owner->id,
            'project_id' => $project->id,
            'title' => 'Cancelled Task',
            'status' => 'cancelled',
            'priority' => 'low',
        ]);
        $project->updateProgress();
        $this->assertEquals(100, $project->fresh()->progress);

        // ProjectMemberController::index returns avatar
        $membersRes = $this->actingAs($owner)->getJson("/api/v1/projects/{$project->id}/members")->assertOk();
        $avatars = collect($membersRes->json('data.members'))->pluck('avatar', 'user_id')->all();
        $this->assertEquals('/storage/avatars/owner.png', $avatars[$owner->id]);
        $this->assertEquals('/storage/avatars/member.png', $avatars[$member->id]);

        // TaskController::store returns assignee with avatar
        $taskRes = $this->actingAs($owner)->postJson('/api/v1/tasks', [
            'title' => 'Assigned Task',
            'project_id' => $project->id,
            'assigned_to' => $member->id,
        ])->assertStatus(201);
        $this->assertEquals('/storage/avatars/member.png', $taskRes->json('data.assignee.avatar'));
    }
}
