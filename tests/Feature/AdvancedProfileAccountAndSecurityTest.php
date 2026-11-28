<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdvancedProfileAccountAndSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('public');

        $this->user = User::factory()->create([
            'email' => 'officer@tuntas.test',
            'name' => 'Security Officer',
            'timezone' => 'Asia/Jakarta',
            'password' => Hash::make('CurrentSecret123!'),
        ]);

        UserSetting::create([
            'user_id' => $this->user->id,
            'theme' => 'dark',
            'email_notifications' => true,
            'in_app_notifications' => true,
            'timezone' => 'Asia/Jakarta',
            'preferences' => ['language' => 'id'],
        ]);
    }

    /**
     * 1. Profile Update: Valid details update successfully.
     */
    public function test_user_can_update_profile_successfully()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/auth/profile', [
            'name' => 'Commander Tuntas',
            'email' => 'officer.updated@tuntas.test',
            'timezone' => 'Asia/Makassar',
            'preferences' => [
                'language' => 'en',
                'default_task_view' => 'board',
            ],
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'name' => 'Commander Tuntas',
                    'email' => 'officer.updated@tuntas.test',
                    'timezone' => 'Asia/Makassar',
                ],
            ]);

        $this->assertDatabaseHas('users', [
            'id' => $this->user->id,
            'name' => 'Commander Tuntas',
            'email' => 'officer.updated@tuntas.test',
            'timezone' => 'Asia/Makassar',
        ]);

        $this->assertDatabaseHas('user_settings', [
            'user_id' => $this->user->id,
            'timezone' => 'Asia/Makassar',
        ]);
    }

    /**
     * 2. Profile Update: Rejects duplicate email taken by another user.
     */
    public function test_update_profile_rejects_duplicate_email()
    {
        User::factory()->create([
            'email' => 'taken@tuntas.test',
            'name' => 'Existing User',
        ]);

        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/auth/profile', [
            'name' => 'Security Officer',
            'email' => 'taken@tuntas.test',
            'timezone' => 'Asia/Jakarta',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    /**
     * 3. Profile Update: Rejects invalid or fake timezone identifier.
     */
    public function test_update_profile_rejects_invalid_timezone()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/auth/profile', [
            'name' => 'Security Officer',
            'email' => 'officer@tuntas.test',
            'timezone' => 'Mars/Olympus_Mons',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['timezone']);
    }

    /**
     * 4. Password Update: Rejects mismatched confirmation.
     */
    public function test_update_password_rejects_mismatched_confirmation()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/auth/password', [
            'current_password' => 'CurrentSecret123!',
            'password' => 'NewStrongPassword888!',
            'password_confirmation' => 'MismatchedPassword999!',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['password']);
    }

    /**
     * 5. Password Update: Rejects wrong current password.
     */
    public function test_update_password_rejects_wrong_current_password()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/auth/password', [
            'current_password' => 'TotallyWrongPassword000!',
            'password' => 'NewStrongPassword888!',
            'password_confirmation' => 'NewStrongPassword888!',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['current_password']);
    }

    /**
     * 6. Password Update: Updates password and optionally revokes other tokens.
     */
    public function test_update_password_success_and_revokes_other_sessions()
    {
        $token1 = $this->user->createToken('Device One');
        $token2 = $this->user->createToken('Device Two');

        // Current session is token2
        Sanctum::actingAs($this->user, ['*']);
        $this->user->withAccessToken($token2->accessToken);

        $response = $this->putJson('/api/v1/auth/password', [
            'current_password' => 'CurrentSecret123!',
            'password' => 'BrandNewPassword123!',
            'password_confirmation' => 'BrandNewPassword123!',
            'logout_other_devices' => true,
        ]);

        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        // Verify password was hashed and changed
        $this->user->refresh();
        $this->assertTrue(Hash::check('BrandNewPassword123!', $this->user->password));

        // Token 1 must be deleted, Token 2 (current) must still exist
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token1->accessToken->id]);
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $token2->accessToken->id]);
    }

    /**
     * 7. Avatar Management: Uploads valid image and generates secure filename.
     */
    public function test_avatar_upload_validates_mime_and_stores_safely()
    {
        Sanctum::actingAs($this->user);

        // 1x1 valid PNG binary (does not depend on GD extension)
        $pngContent = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $file = UploadedFile::fake()->createWithContent('avatar.png', $pngContent);

        $response = $this->postJson('/api/v1/auth/avatar', [
            'avatar' => $file,
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
            ]);

        $avatarUrl = $response->json('data.avatar');
        $this->assertStringStartsWith('/storage/avatars/avatar_' . $this->user->id . '_', $avatarUrl);

        $filePath = str_replace('/storage/', '', $avatarUrl);
        Storage::disk('public')->assertExists($filePath);

        $this->assertDatabaseHas('users', [
            'id' => $this->user->id,
            'avatar' => $avatarUrl,
        ]);
    }

    /**
     * 8. Avatar Management: Strictly rejects SVG and dangerous executables.
     */
    public function test_avatar_upload_rejects_svg_and_executables()
    {
        Sanctum::actingAs($this->user);

        // 1. Rejects SVG
        $svgFile = UploadedFile::fake()->create('malicious.svg', 50, 'image/svg+xml');
        $responseSvg = $this->postJson('/api/v1/auth/avatar', ['avatar' => $svgFile]);
        $responseSvg->assertStatus(422)
            ->assertJsonValidationErrors(['avatar']);

        // 2. Rejects Script / Executable
        $exeFile = UploadedFile::fake()->create('payload.php', 10, 'application/x-php');
        $responseExe = $this->postJson('/api/v1/auth/avatar', ['avatar' => $exeFile]);
        $responseExe->assertStatus(422)
            ->assertJsonValidationErrors(['avatar']);
    }

    /**
     * 9. Avatar Management: Rejects files exceeding 2MB size limit.
     */
    public function test_avatar_upload_rejects_file_over_2mb()
    {
        Sanctum::actingAs($this->user);

        // 2.5 MB file (2560 KB > 2048 KB limit)
        $largeFile = UploadedFile::fake()->create('huge.jpg', 2560, 'image/jpeg');

        $response = $this->postJson('/api/v1/auth/avatar', ['avatar' => $largeFile]);
        $response->assertStatus(422)
            ->assertJsonValidationErrors(['avatar']);
    }

    /**
     * 10. Avatar Management: Safely deletes avatar and purges file from disk.
     */
    public function test_avatar_deletion_cleans_up_stored_file()
    {
        Sanctum::actingAs($this->user);

        // Upload initial avatar with real PNG binary
        $pngContent = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==');
        $file = UploadedFile::fake()->createWithContent('profile.png', $pngContent);
        $uploadRes = $this->postJson('/api/v1/auth/avatar', ['avatar' => $file]);
        $avatarUrl = $uploadRes->json('data.avatar');
        $filePath = str_replace('/storage/', '', $avatarUrl);

        Storage::disk('public')->assertExists($filePath);

        // Delete avatar
        $deleteRes = $this->deleteJson('/api/v1/auth/avatar');
        $deleteRes->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'avatar' => null,
                ],
            ]);

        Storage::disk('public')->assertMissing($filePath);
        $this->assertDatabaseHas('users', [
            'id' => $this->user->id,
            'avatar' => null,
        ]);
    }

    /**
     * 11. Sessions Management: Lists active tokens with current indicator.
     */
    public function test_user_can_list_active_tokens_with_current_indicator()
    {
        $token1 = $this->user->createToken('Mobile App');
        $token2 = $this->user->createToken('Desktop Chrome');

        Sanctum::actingAs($this->user, ['*']);
        $this->user->withAccessToken($token2->accessToken);

        $response = $this->getJson('/api/v1/auth/tokens');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data' => [
                    '*' => ['id', 'name', 'last_used_at', 'created_at', 'is_current'],
                ],
            ]);

        $tokens = collect($response->json('data'));
        $currentToken = $tokens->firstWhere('id', $token2->accessToken->id);
        $otherToken = $tokens->firstWhere('id', $token1->accessToken->id);

        $this->assertTrue($currentToken['is_current']);
        $this->assertFalse($otherToken['is_current']);
    }

    /**
     * 12. Sessions Management: User can revoke a specific session token.
     */
    public function test_user_can_revoke_specific_token()
    {
        $token1 = $this->user->createToken('Device to Revoke');
        $token2 = $this->user->createToken('Current Device');

        Sanctum::actingAs($this->user, ['*']);
        $this->user->withAccessToken($token2->accessToken);

        $response = $this->deleteJson('/api/v1/auth/tokens/' . $token1->accessToken->id);

        $response->assertStatus(200)
            ->assertJson(['success' => true]);

        $this->assertDatabaseMissing('personal_access_tokens', [
            'id' => $token1->accessToken->id,
        ]);
    }

    /**
     * 13. Sessions Management: User cannot revoke another user's session token.
     */
    public function test_user_cannot_revoke_another_users_token()
    {
        $otherUser = User::factory()->create();
        $otherToken = $otherUser->createToken('Victim Device');

        Sanctum::actingAs($this->user);

        $response = $this->deleteJson('/api/v1/auth/tokens/' . $otherToken->accessToken->id);

        $response->assertStatus(404);

        $this->assertDatabaseHas('personal_access_tokens', [
            'id' => $otherToken->accessToken->id,
        ]);
    }

    /**
     * 14. Sessions Management: User can revoke all other sessions.
     */
    public function test_user_can_revoke_all_other_sessions()
    {
        $token1 = $this->user->createToken('Device 1');
        $token2 = $this->user->createToken('Device 2');
        $current = $this->user->createToken('Current Device');

        Sanctum::actingAs($this->user, ['*']);
        $this->user->withAccessToken($current->accessToken);

        $response = $this->postJson('/api/v1/auth/tokens/revoke-others');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'revoked_count' => 2,
            ]);

        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token1->accessToken->id]);
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $token2->accessToken->id]);
        $this->assertDatabaseHas('personal_access_tokens', ['id' => $current->accessToken->id]);
    }
}
