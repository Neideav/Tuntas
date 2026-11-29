<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\UserSetting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class GlobalThemeEngineTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create([
            'email' => 'themetester@tuntas.test',
            'name' => 'Theme Tester',
        ]);
    }

    /**
     * Test 1: User can set theme to 'system' via PUT /api/v1/settings.
     */
    public function test_user_can_set_theme_to_system_via_settings_endpoint(): void
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/settings', [
            'theme' => 'system',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'theme' => 'system',
                ],
            ]);

        $this->assertDatabaseHas('user_settings', [
            'user_id' => $this->user->id,
            'theme' => 'system',
        ]);
    }

    /**
     * Test 2: User can switch between all valid theme modes (light, dark, cyber, system).
     */
    public function test_user_can_switch_between_all_valid_themes(): void
    {
        Sanctum::actingAs($this->user);

        $validThemes = ['light', 'dark', 'cyber', 'system'];

        foreach ($validThemes as $theme) {
            $response = $this->putJson('/api/v1/settings', [
                'theme' => $theme,
            ]);

            $response->assertStatus(200)
                ->assertJson([
                    'success' => true,
                    'data' => [
                        'theme' => $theme,
                    ],
                ]);

            $this->assertDatabaseHas('user_settings', [
                'user_id' => $this->user->id,
                'theme' => $theme,
            ]);
        }
    }

    /**
     * Test 3: Invalid theme choice is rejected with a 422 validation error.
     */
    public function test_invalid_theme_is_rejected_with_validation_error(): void
    {
        Sanctum::actingAs($this->user);

        $invalidThemes = ['neon', 'matrix', 'solarized', 'black_and_white'];

        foreach ($invalidThemes as $invalidTheme) {
            $response = $this->putJson('/api/v1/settings', [
                'theme' => $invalidTheme,
            ]);

            $response->assertStatus(422)
                ->assertJsonValidationErrors(['theme']);
        }
    }

    /**
     * Test 4: User can update theme to 'system' via PUT /api/v1/auth/profile.
     */
    public function test_user_can_update_theme_to_system_via_profile_endpoint(): void
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/auth/profile', [
            'name' => 'Updated Tester',
            'theme' => 'system',
        ]);

        $response->assertStatus(200);

        $this->assertDatabaseHas('user_settings', [
            'user_id' => $this->user->id,
            'theme' => 'system',
        ]);
    }

    /**
     * Test 5: User can retrieve settings and receives the saved theme.
     */
    public function test_user_can_retrieve_settings_with_active_theme(): void
    {
        UserSetting::updateOrCreate(
            ['user_id' => $this->user->id],
            ['theme' => 'system']
        );

        Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/v1/settings');

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'theme' => 'system',
                ],
            ]);
    }

    /**
     * Test 6: Unauthenticated guests cannot access or mutate settings.
     */
    public function test_unauthenticated_guests_cannot_access_or_mutate_settings(): void
    {
        $this->getJson('/api/v1/settings')->assertStatus(401);

        $this->putJson('/api/v1/settings', ['theme' => 'system'])->assertStatus(401);
    }

    /**
     * Test 7: User settings record is initialized properly if none exists yet.
     */
    public function test_user_settings_record_initialized_on_first_save(): void
    {
        $freshUser = User::factory()->create([
            'email' => 'fresh@tuntas.test',
            'name' => 'Fresh User',
        ]);

        $this->assertDatabaseMissing('user_settings', [
            'user_id' => $freshUser->id,
        ]);

        Sanctum::actingAs($freshUser);

        $response = $this->putJson('/api/v1/settings', [
            'theme' => 'system',
        ]);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'theme' => 'system',
                ],
            ]);

        $this->assertDatabaseHas('user_settings', [
            'user_id' => $freshUser->id,
            'theme' => 'system',
        ]);
    }
}
