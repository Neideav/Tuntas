<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectInvitation;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MultiMethodInvitationSystemTest extends TestCase
{
    use RefreshDatabase;

    protected User $owner;
    protected User $member;
    protected Project $project;

    protected function setUp(): void
    {
        parent::setUp();

        $this->owner = User::factory()->create(['email' => 'owner@tuntas.test']);
        $this->member = User::factory()->create(['email' => 'member@tuntas.test']);

        $this->project = Project::create([
            'user_id' => $this->owner->id,
            'title' => 'Tuntas Workspace Test',
            'description' => 'Collaboration workspace for testing',
            'color' => '#2563EB',
            'status' => 'active',
        ]);

        ProjectRole::ensureBuiltinRolesForProject($this->project);

        ProjectMember::create([
            'project_id' => $this->project->id,
            'user_id' => $this->owner->id,
            'role' => 'owner',
            'joined_at' => now(),
        ]);
    }

    /**
     * 1. Invite by Email: single and bulk invite
     */
    public function test_invite_by_email_supports_single_and_bulk(): void
    {
        $res = $this->actingAs($this->owner)->postJson("/api/v1/projects/{$this->project->id}/invitations", [
            'emails' => [
                'dev1@tuntas.test',
                'dev2@tuntas.test',
            ],
            'role' => 'member',
            'message' => 'Silakan bergabung ke tim!',
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('project_invitations', [
            'project_id' => $this->project->id,
            'email' => 'dev1@tuntas.test',
            'invitation_method' => 'email',
            'status' => 'pending',
        ]);

        $this->assertDatabaseHas('project_invitations', [
            'project_id' => $this->project->id,
            'email' => 'dev2@tuntas.test',
            'invitation_method' => 'email',
            'status' => 'pending',
        ]);
    }

    /**
     * 2. Invite by Link: generates token, respects expiration and max uses
     */
    public function test_invite_by_link_lifecycle(): void
    {
        $res = $this->actingAs($this->owner)->postJson("/api/v1/projects/{$this->project->id}/invitations/link", [
            'role' => 'member',
            'expires_in_days' => 14,
            'max_uses' => 2,
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('success', true);

        $token = $res->json('data.token');
        $this->assertNotEmpty($token);

        // Preview link without authentication
        $previewRes = $this->getJson("/api/v1/invitations/{$token}/preview");
        $previewRes->assertStatus(200)
            ->assertJsonPath('data.project_title', 'Tuntas Workspace Test')
            ->assertJsonPath('data.can_join', true)
            ->assertJsonPath('data.max_uses', 2)
            ->assertJsonPath('data.current_uses', 0);

        // User A joins via link
        $userA = User::factory()->create(['email' => 'usera@tuntas.test']);
        $acceptA = $this->actingAs($userA)->postJson("/api/v1/invitations/{$token}/accept");
        $acceptA->assertStatus(200)->assertJsonPath('success', true);

        $this->assertDatabaseHas('project_members', [
            'project_id' => $this->project->id,
            'user_id' => $userA->id,
        ]);

        // User B joins via link (reaches max_uses = 2)
        $userB = User::factory()->create(['email' => 'userb@tuntas.test']);
        $acceptB = $this->actingAs($userB)->postJson("/api/v1/invitations/{$token}/accept");
        $acceptB->assertStatus(200)->assertJsonPath('success', true);

        // Invitation should now be exhausted
        $this->assertDatabaseHas('project_invitations', [
            'token' => $token,
            'status' => 'exhausted',
            'current_uses' => 2,
        ]);

        // User C tries to join exhausted link -> rejected with 422
        $userC = User::factory()->create(['email' => 'userc@tuntas.test']);
        $acceptC = $this->actingAs($userC)->postJson("/api/v1/invitations/{$token}/accept");
        $acceptC->assertStatus(422)
            ->assertJsonPath('success', false);
    }

    /**
     * 3. Invite by Code: generates TNT-XXXX-XXXX, validate endpoint, join endpoint
     */
    public function test_invite_by_code_lifecycle(): void
    {
        $res = $this->actingAs($this->owner)->postJson("/api/v1/projects/{$this->project->id}/invitations/code", [
            'role' => 'member',
            'expires_in_days' => 7,
            'max_uses' => 5,
        ]);

        $res->assertStatus(201)
            ->assertJsonPath('success', true);

        $code = $res->json('data.code');
        $this->assertMatchesRegularExpression('/^TNT-[A-Z0-9]{4}-[A-Z0-9]{4}$/', $code);

        // Public validation of code
        $validateRes = $this->postJson('/api/v1/invitations/code/validate', [
            'code' => $code,
        ]);
        $validateRes->assertStatus(200)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.code', $code)
            ->assertJsonPath('data.can_join', true);

        // Authenticated user joins via code
        $user = User::factory()->create(['email' => 'codejoiner@tuntas.test']);
        $joinRes = $this->actingAs($user)->postJson('/api/v1/invitations/code/join', [
            'code' => $code,
        ]);

        $joinRes->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('project_members', [
            'project_id' => $this->project->id,
            'user_id' => $user->id,
            'role' => 'member',
        ]);
    }

    /**
     * 4. Revoke and Regenerate invitation
     */
    public function test_revoke_and_regenerate_invitation(): void
    {
        $res = $this->actingAs($this->owner)->postJson("/api/v1/projects/{$this->project->id}/invitations/link", [
            'role' => 'member',
        ]);
        $invitationId = $res->json('data.id');
        $token = $res->json('data.token');

        // Revoke invitation
        $revokeRes = $this->actingAs($this->owner)->deleteJson("/api/v1/projects/{$this->project->id}/invitations/{$invitationId}");
        $revokeRes->assertStatus(200)
            ->assertJsonPath('success', true);

        $this->assertDatabaseHas('project_invitations', [
            'id' => $invitationId,
            'status' => 'revoked',
        ]);

        // Attempting to join revoked invitation must fail with 422
        $user = User::factory()->create(['email' => 'tryrevoked@tuntas.test']);
        $attemptRes = $this->actingAs($user)->postJson("/api/v1/invitations/{$token}/accept");
        $attemptRes->assertStatus(422)
            ->assertJsonPath('success', false);

        // Regenerate invitation
        $regenRes = $this->actingAs($this->owner)->postJson("/api/v1/projects/{$this->project->id}/invitations/{$invitationId}/regenerate");
        $regenRes->assertStatus(200)
            ->assertJsonPath('success', true);

        $newToken = $regenRes->json('data.token');
        $this->assertNotEquals($token, $newToken);

        $this->assertDatabaseHas('project_invitations', [
            'id' => $invitationId,
            'token' => $newToken,
            'status' => 'pending',
        ]);
    }
}
