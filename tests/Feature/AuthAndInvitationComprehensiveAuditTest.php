<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectInvitation;
use App\Models\ProjectMember;
use App\Models\ProjectRole;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class AuthAndInvitationComprehensiveAuditTest extends TestCase
{
    use RefreshDatabase;

    public function test_full_auth_lifecycle_with_email_normalization_and_token_revocation(): void
    {
        // 1. Register with mixed-case and whitespace email
        $registerRes = $this->postJson('/api/v1/auth/register', [
            'name' => 'Audit User',
            'email' => '  Audit.User@Tuntas.App  ',
            'password' => 'SecretPass123!',
            'password_confirmation' => 'SecretPass123!',
        ]);

        $registerRes->assertStatus(201)
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.user.email', 'audit.user@tuntas.app')
            ->assertJsonPath('data.user.role', 'student');

        $token1 = $registerRes->json('data.token');
        $this->assertNotEmpty($token1);

        $user = User::where('email', 'audit.user@tuntas.app')->firstOrFail();
        $this->assertTrue(Hash::check('SecretPass123!', $user->password));
        $this->assertNotSame('SecretPass123!', $user->password);
        $this->assertDatabaseHas('user_settings', ['user_id' => $user->id]);

        // 2. Duplicate registration with different casing must fail
        $dupRes = $this->postJson('/api/v1/auth/register', [
            'name' => 'Duplicate User',
            'email' => 'AUDIT.USER@TUNTAS.APP',
            'password' => 'SecretPass123!',
            'password_confirmation' => 'SecretPass123!',
        ]);
        $dupRes->assertStatus(422)->assertJsonValidationErrors(['email']);

        // 3. Session check via /auth/me
        $this->withHeader('Authorization', "Bearer {$token1}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.email', 'audit.user@tuntas.app');

        // 4. Logout revokes token1
        $this->withHeader('Authorization', "Bearer {$token1}")
            ->postJson('/api/v1/auth/logout')
            ->assertStatus(200);

        $this->app['auth']->forgetGuards();

        $this->withHeader('Authorization', "Bearer {$token1}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(401);

        // 5. Login with uppercase email variant succeeds and issues new working token
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'email' => 'Audit.User@TUNTAS.APP',
            'password' => 'SecretPass123!',
        ]);

        $loginRes->assertStatus(200)
            ->assertJsonPath('data.user.email', 'audit.user@tuntas.app');

        $token2 = $loginRes->json('data.token');
        $this->assertNotSame($token1, $token2);

        $this->withHeader('Authorization', "Bearer {$token2}")
            ->getJson('/api/v1/auth/me')
            ->assertStatus(200);
    }

    public function test_forgot_password_hides_reset_token_in_production_environment(): void
    {
        $user = User::factory()->create([
            'email' => 'reset@tuntas.app',
        ]);

        $originalEnv = $this->app['env'];
        $this->app['env'] = 'production';

        try {
            $res = $this->postJson('/api/v1/auth/forgot-password', [
                'email' => '  RESET@Tuntas.App ',
            ]);

            $res->assertStatus(200)
                ->assertJson(['success' => true]);

            $this->assertArrayNotHasKey('data', $res->json());
            $this->assertNull($res->json('data.reset_token'));
            $this->assertDatabaseHas('password_reset_tokens', ['email' => $user->email]);
        } finally {
            $this->app['env'] = $originalEnv;
        }
    }

    public function test_unified_invitation_link_and_code_contract_security_and_edge_cases(): void
    {
        $owner = User::factory()->create(['email' => 'owner@tuntas.app']);
        $invitee = User::factory()->create(['email' => 'invitee@tuntas.app']);
        $otherUser = User::factory()->create(['email' => 'other@tuntas.app']);

        $project = Project::create([
            'user_id' => $owner->id,
            'title' => 'Audit Security Workspace',
            'description' => 'Project for invitation audit',
            'status' => 'active',
        ]);
        ProjectRole::ensureBuiltinRolesForProject($project);
        $memberRole = ProjectRole::where('project_id', $project->id)->where('slug', 'member')->firstOrFail();

        // Owner creates an invitation link (max 1 use)
        $linkRes = $this->actingAs($owner)
            ->postJson("/api/v1/projects/{$project->id}/invitations/link", [
                'role_id' => $memberRole->id,
                'expires_in_days' => 7,
                'max_uses' => 1,
            ]);
        $linkRes->assertStatus(201);
        $linkToken = $linkRes->json('data.token');

        // Public preview includes unified is_valid + can_join + error_reason
        $previewRes = $this->getJson("/api/v1/invitations/{$linkToken}/preview");
        $previewRes->assertStatus(200)
            ->assertJsonPath('data.is_valid', true)
            ->assertJsonPath('data.can_join', true)
            ->assertJsonPath('data.status', 'valid')
            ->assertJsonPath('data.error_reason', null);

        // Invitee accepts link while attempting to forge role=owner in body -> role stays 'member'
        $acceptRes = $this->actingAs($invitee)
            ->postJson("/api/v1/invitations/{$linkToken}/accept", [
                'role' => 'owner',
            ]);
        $acceptRes->assertStatus(200)
            ->assertJsonPath('data.role', 'member');

        $this->assertDatabaseHas('project_members', [
            'project_id' => $project->id,
            'user_id' => $invitee->id,
            'role' => 'member',
        ]);

        // Re-accepting by same member returns idempotent 200 if valid, or since max_uses=1 -> exhausted for another user
        $exhaustedRes = $this->actingAs($otherUser)
            ->postJson("/api/v1/invitations/{$linkToken}/accept");
        $exhaustedRes->assertStatus(422);

        $this->getJson("/api/v1/invitations/{$linkToken}/preview")
            ->assertStatus(200)
            ->assertJsonPath('data.is_valid', false)
            ->assertJsonPath('data.status', 'exhausted');

        // Owner creates an invitation code
        $codeRes = $this->actingAs($owner)
            ->postJson("/api/v1/projects/{$project->id}/invitations/code", [
                'role_id' => $memberRole->id,
                'expires_in_days' => 7,
                'max_uses' => 5,
            ]);
        $codeRes->assertStatus(201);
        $code = $codeRes->json('data.code');

        // validateCode returns unified is_valid=true and does NOT leak token
        $validateRes = $this->postJson('/api/v1/invitations/code/validate', [
            'code' => strtolower("  {$code}  "),
        ]);
        $validateRes->assertStatus(200)
            ->assertJsonPath('data.is_valid', true)
            ->assertJsonPath('data.can_join', true)
            ->assertJsonPath('data.code', $code);
        $this->assertNull($validateRes->json('data.token'));

        // otherUser joins using lowercase/padded code -> normalized cleanly
        $joinRes = $this->actingAs($otherUser)
            ->postJson('/api/v1/invitations/code/join', [
                'code' => strtolower("  {$code}  "),
            ]);
        $joinRes->assertStatus(200)
            ->assertJsonPath('data.role', 'member');

        // Same user joining again is idempotent and does not consume additional use quota
        $this->actingAs($otherUser)
            ->postJson('/api/v1/invitations/code/join', ['code' => $code])
            ->assertStatus(200)
            ->assertJsonPath('data.is_already_member', true);
        $this->assertDatabaseHas('project_invitations', [
            'code' => $code,
            'current_uses' => 1,
        ]);

        // Revoking code rejects new join attempts and marks preview is_valid=false
        $codeInviteId = $codeRes->json('data.id');
        $this->actingAs($owner)
            ->deleteJson("/api/v1/projects/{$project->id}/invitations/{$codeInviteId}")
            ->assertStatus(200);

        $this->postJson('/api/v1/invitations/code/validate', ['code' => $code])
            ->assertStatus(200)
            ->assertJsonPath('data.is_valid', false)
            ->assertJsonPath('data.status', 'revoked');

        $thirdUser = User::factory()->create(['email' => 'third@tuntas.app']);
        $this->actingAs($thirdUser)
            ->postJson('/api/v1/invitations/code/join', ['code' => $code])
            ->assertStatus(422);

        // Email invitation masks recipient_email publicly and rejects wrong user with 403
        $emailInvite = ProjectInvitation::create([
            'project_id' => $project->id,
            'inviter_id' => $owner->id,
            'invitation_method' => 'email',
            'email' => 'target@tuntas.app',
            'role_id' => $memberRole->id,
            'role' => 'member',
            'token' => str_repeat('a', 64),
            'status' => 'pending',
            'max_uses' => 1,
            'current_uses' => 0,
            'expires_at' => now()->addDays(2),
        ]);

        $emailPreview = $this->getJson("/api/v1/invitations/{$emailInvite->token}/preview");
        $emailPreview->assertStatus(200);
        $this->assertNotSame('target@tuntas.app', $emailPreview->json('data.recipient_email'));

        $this->actingAs($thirdUser)
            ->postJson("/api/v1/invitations/{$emailInvite->token}/accept")
            ->assertStatus(403);
    }
}
