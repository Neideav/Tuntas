<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\User;
use App\Models\UserSetting;
use App\Services\NotificationService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class FoundationAuditAndHardeningTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create([
            'email' => 'auditor@tuntas.test',
            'name' => 'Security Auditor',
            'timezone' => 'Asia/Jakarta',
        ]);
    }

    /**
     * 1. Harmonized idempotency sliding window with database unique constraint.
     */
    public function test_notification_idempotency_window_allows_reuse_after_expiration()
    {
        $service = app(NotificationService::class);
        $key = 'task.assigned.test.window.key';

        // 1. Initial creation
        $notif1 = $service->createIdempotent(
            userId: $this->user->id,
            title: 'Initial Assignment',
            message: 'First task assignment',
            type: 'task_assigned',
            idempotencyKey: $key,
            dedupeWindowMinutes: 5
        );
        $this->assertNotNull($notif1);

        // 2. Immediate repeat within 5 minutes -> Suppressed (returns null)
        $notif2 = $service->createIdempotent(
            userId: $this->user->id,
            title: 'Immediate Duplicate',
            message: 'Should be suppressed',
            type: 'task_assigned',
            idempotencyKey: $key,
            dedupeWindowMinutes: 5
        );
        $this->assertNull($notif2);

        // 3. Fast-forward time past the 5-minute window (10 minutes into the future)
        \Carbon\Carbon::setTestNow(\Carbon\Carbon::now()->addMinutes(10));

        // 4. Repeat after window expires -> Successfully creates new notification
        $notif3 = $service->createIdempotent(
            userId: $this->user->id,
            title: 'Re-assignment after 10 min',
            message: 'Task re-assigned',
            type: 'task_assigned',
            idempotencyKey: $key,
            dedupeWindowMinutes: 5
        );
        $this->assertNotNull($notif3);
        $this->assertNotEquals($notif1->id, $notif3->id);

        // Previous notification keeps its historical idempotency key (no destructive updates)
        $this->assertNotNull($notif1->fresh()->idempotency_key);
        $this->assertNotNull($notif3->fresh()->idempotency_key);
        $this->assertNotEquals($notif1->fresh()->idempotency_key, $notif3->fresh()->idempotency_key);

        \Carbon\Carbon::setTestNow(); // Reset test time
    }

    /**
     * 2. Quiet hours validation rejects invalid time strings (like 25:99, 99:99).
     */
    public function test_quiet_hours_strictly_validates_24_hour_format()
    {
        // Invalid hours (25:99) -> 422
        $resInvalid = $this->actingAs($this->user, 'sanctum')->putJson('/api/v1/notifications/preferences', [
            'quiet_hours_start' => '25:99',
            'quiet_hours_end' => '07:00',
        ]);
        $resInvalid->assertStatus(422)
            ->assertJsonValidationErrors(['quiet_hours_start']);

        // Invalid minutes (22:75) -> 422
        $resInvalid2 = $this->actingAs($this->user, 'sanctum')->putJson('/api/v1/notifications/preferences', [
            'quiet_hours_start' => '22:75',
            'quiet_hours_end' => '07:00',
        ]);
        $resInvalid2->assertStatus(422)
            ->assertJsonValidationErrors(['quiet_hours_start']);

        // Valid times (22:00 to 07:00) -> 200 OK
        $resValid = $this->actingAs($this->user, 'sanctum')->putJson('/api/v1/notifications/preferences', [
            'quiet_hours_start' => '22:00',
            'quiet_hours_end' => '07:00',
        ]);
        $resValid->assertStatus(200);
    }

    /**
     * 3. Single atomic request to update profile and preferences in AuthController.
     */
    public function test_settings_and_profile_can_be_saved_atomically_in_single_request()
    {
        $res = $this->actingAs($this->user, 'sanctum')->putJson('/api/v1/auth/profile', [
            'name' => 'Auditor Renamed',
            'timezone' => 'Asia/Makassar',
            'theme' => 'cyber',
            'email_notifications' => false,
            'in_app_notifications' => true,
        ]);

        $res->assertStatus(200);

        // User table updated
        $this->assertEquals('Auditor Renamed', $this->user->fresh()->name);
        $this->assertEquals('Asia/Makassar', $this->user->fresh()->timezone);

        // UserSetting table updated atomically
        $setting = UserSetting::where('user_id', $this->user->id)->first();
        $this->assertNotNull($setting);
        $this->assertEquals('cyber', $setting->theme);
        $this->assertFalse((bool) $setting->email_notifications);
        $this->assertTrue((bool) $setting->in_app_notifications);
    }

    /**
     * 4. UserSettingController update supports name, timezone and theme atomically.
     */
    public function test_user_setting_controller_updates_settings_atomically()
    {
        $res = $this->actingAs($this->user, 'sanctum')->putJson('/api/v1/settings', [
            'name' => 'Auditor Via Settings',
            'theme' => 'dark',
            'timezone' => 'UTC',
            'daily_digest' => true,
        ]);

        $res->assertStatus(200);
        $this->assertEquals('Auditor Via Settings', $this->user->fresh()->name);
        $this->assertEquals('UTC', $this->user->fresh()->timezone);

        $setting = UserSetting::where('user_id', $this->user->id)->first();
        $this->assertEquals('dark', $setting->theme);
        $this->assertTrue((bool) $setting->daily_digest);
    }
}
