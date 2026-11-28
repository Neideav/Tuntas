<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\Task;
use App\Models\User;
use App\Models\UserSetting;
use App\Services\NotificationService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class AdvancedNotificationPreferencesAndReminderTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;
    protected NotificationService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->user = User::factory()->create([
            'email' => 'sarah.connor@tuntas.test',
            'name' => 'Sarah Connor',
            'timezone' => 'Asia/Jakarta',
        ]);

        $this->service = app(NotificationService::class);
    }

    /**
     * 1. GET /notifications/preferences returns complete structure including 9 modules and channels.
     */
    public function test_user_can_retrieve_consolidated_notification_preferences()
    {
        Sanctum::actingAs($this->user);

        $response = $this->getJson('/api/v1/notifications/preferences');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'email_notifications',
                    'in_app_notifications',
                    'daily_digest',
                    'timezone',
                    'task_reminders',
                    'project_reminders',
                    'habit_reminders',
                    'goal_reminders',
                    'learning_reminders',
                    'exam_reminders',
                    'mention_notifications',
                    'report_notifications',
                    'note_notifications',
                    'preferred_reminder_time',
                    'quiet_hours_enabled',
                    'quiet_hours_start',
                    'quiet_hours_end',
                ],
            ]);

        $data = $response->json('data');
        $this->assertTrue($data['in_app_notifications']);
        $this->assertTrue($data['task_reminders']);
        $this->assertTrue($data['project_reminders']);
        $this->assertTrue($data['habit_reminders']);
        $this->assertTrue($data['goal_reminders']);
        $this->assertTrue($data['learning_reminders']);
        $this->assertTrue($data['exam_reminders']);
        $this->assertTrue($data['mention_notifications']);
        $this->assertTrue($data['report_notifications']);
        $this->assertTrue($data['note_notifications']);
        $this->assertEquals('Asia/Jakarta', $data['timezone']);
    }

    /**
     * 2. PUT /notifications/preferences updates channels and all 9 module toggles.
     */
    public function test_user_can_update_notification_preferences_channels_and_modules()
    {
        Sanctum::actingAs($this->user);

        $payload = [
            'email_notifications' => false,
            'in_app_notifications' => true,
            'daily_digest' => true,
            'task_reminders' => false,
            'project_reminders' => false,
            'habit_reminders' => true,
            'goal_reminders' => false,
            'learning_reminders' => false,
            'exam_reminders' => false,
            'mention_notifications' => true,
            'report_notifications' => false,
            'note_notifications' => false,
            'quiet_hours_enabled' => true,
            'quiet_hours_start' => '23:00',
            'quiet_hours_end' => '06:00',
            'preferred_reminder_time' => '08:30',
            'timezone' => 'Asia/Makassar',
        ];

        $response = $this->putJson('/api/v1/notifications/preferences', $payload);

        $response->assertStatus(200)
            ->assertJson([
                'success' => true,
                'data' => [
                    'email_notifications' => false,
                    'in_app_notifications' => true,
                    'daily_digest' => true,
                    'task_reminders' => false,
                    'project_reminders' => false,
                    'habit_reminders' => true,
                    'goal_reminders' => false,
                    'learning_reminders' => false,
                    'exam_reminders' => false,
                    'mention_notifications' => true,
                    'report_notifications' => false,
                    'note_notifications' => false,
                    'quiet_hours_enabled' => true,
                    'quiet_hours_start' => '23:00',
                    'quiet_hours_end' => '06:00',
                    'preferred_reminder_time' => '08:30',
                    'timezone' => 'Asia/Makassar',
                ],
            ]);

        $settings = UserSetting::where('user_id', $this->user->id)->first();
        $this->assertFalse((bool) $settings->email_notifications);
        $this->assertTrue((bool) $settings->in_app_notifications);
        $this->assertTrue((bool) $settings->daily_digest);
        $this->assertEquals('Asia/Makassar', $settings->timezone);
        $this->assertFalse($settings->preferences['task_reminders']);
        $this->assertTrue($settings->preferences['quiet_hours_enabled']);
        $this->assertEquals('23:00', $settings->preferences['quiet_hours_start']);
    }

    /**
     * 3. PUT /notifications/preferences rejects identical start and end times for quiet hours.
     */
    public function test_validation_rejects_identical_quiet_hours_start_and_end()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/notifications/preferences', [
            'quiet_hours_start' => '22:00',
            'quiet_hours_end' => '22:00',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['quiet_hours_end']);
    }

    /**
     * 4. PUT /notifications/preferences rejects invalid time format.
     */
    public function test_validation_rejects_invalid_time_format()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/notifications/preferences', [
            'preferred_reminder_time' => '25:70',
            'quiet_hours_start' => 'not-a-time',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['preferred_reminder_time', 'quiet_hours_start']);
    }

    /**
     * 5. PUT /notifications/preferences rejects invalid timezone string.
     */
    public function test_validation_rejects_invalid_timezone()
    {
        Sanctum::actingAs($this->user);

        $response = $this->putJson('/api/v1/notifications/preferences', [
            'timezone' => 'Antarctica/NonExistentZone',
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors(['timezone']);
    }

    /**
     * 6. Quiet Hours daytime evaluation: 13:00 to 17:00.
     */
    public function test_quiet_hours_evaluation_daytime_range()
    {
        $prefs = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start' => '13:00',
            'quiet_hours_end' => '17:00',
        ];

        // Active within interval
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 13, 0, 0)));
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 14, 30, 0)));
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 16, 59, 0)));

        // Inactive outside interval
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 12, 59, 0)));
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 17, 0, 0)));
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 18, 0, 0)));
    }

    /**
     * 7. Quiet Hours overnight evaluation: 22:00 to 07:00 (spans midnight).
     */
    public function test_quiet_hours_evaluation_overnight_range()
    {
        $prefs = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start' => '22:00',
            'quiet_hours_end' => '07:00',
        ];

        // Active at night and early morning before 07:00
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 22, 0, 0)));
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 23, 45, 0)));
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 0, 30, 0)));
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 3, 0, 0)));
        $this->assertTrue($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 6, 59, 0)));

        // Inactive during daytime after 07:00 and before 22:00
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 7, 0, 0)));
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 12, 0, 0)));
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 21, 59, 0)));
    }

    /**
     * 8. Quiet hours disabled flag bypasses quiet hours even during matching time range.
     */
    public function test_quiet_hours_disabled_flag_bypasses_quiet_hours()
    {
        $prefs = [
            'quiet_hours_enabled' => false,
            'quiet_hours_start' => '22:00',
            'quiet_hours_end' => '07:00',
        ];

        // Even at 23:00, isQuietHours must return false because quiet_hours_enabled is false
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 23, 0, 0)));
    }

    /**
     * 9. Identical start and end time is treated as 0-minute duration (disabled).
     */
    public function test_quiet_hours_identical_start_and_end_treated_as_zero_duration()
    {
        $prefs = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start' => '10:00',
            'quiet_hours_end' => '10:00',
        ];

        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 10, 0, 0)));
        $this->assertFalse($this->service->isQuietHours($prefs, Carbon::create(2026, 11, 29, 10, 30, 0)));
    }

    /**
     * 10. In-App Notifications disabled suppresses all notification creation.
     */
    public function test_in_app_notifications_toggle_off_suppresses_notifications()
    {
        UserSetting::updateOrCreate(
            ['user_id' => $this->user->id],
            ['in_app_notifications' => false]
        );

        $notif = $this->service->createIdempotent(
            userId: $this->user->id,
            title: 'Test Notification',
            message: 'This should be suppressed.',
            type: 'system'
        );

        $this->assertNull($notif);
        $this->assertDatabaseMissing('notifications', [
            'user_id' => $this->user->id,
            'title' => 'Test Notification',
        ]);
    }

    /**
     * 11. Individual module toggles suppress corresponding notification types.
     */
    public function test_module_toggles_suppress_corresponding_notification_types()
    {
        // Suppress task reminders and notes, allow mentions and reports
        UserSetting::updateOrCreate(
            ['user_id' => $this->user->id],
            [
                'in_app_notifications' => true,
                'preferences' => [
                    'task_reminders' => false,
                    'note_notifications' => false,
                    'mention_notifications' => true,
                    'report_notifications' => true,
                ],
            ]
        );

        // Task notification suppressed
        $taskNotif = $this->service->createIdempotent(
            userId: $this->user->id,
            title: 'Task Due',
            message: 'Task is due tomorrow.',
            type: 'deadline'
        );
        $this->assertNull($taskNotif);

        // Note notification suppressed
        $noteNotif = $this->service->createIdempotent(
            userId: $this->user->id,
            title: 'Note Comment',
            message: 'Someone commented.',
            type: 'note_commented'
        );
        $this->assertNull($noteNotif);

        // Mention notification allowed
        $mentionNotif = $this->service->createIdempotent(
            userId: $this->user->id,
            title: 'User Mentioned',
            message: 'You were mentioned.',
            type: 'user_mentioned'
        );
        $this->assertNotNull($mentionNotif);
        $this->assertDatabaseHas('notifications', [
            'id' => $mentionNotif->id,
            'type' => 'user_mentioned',
        ]);
    }

    /**
     * 12. Scanner Idempotency: multiple executions do not duplicate reminders.
     */
    public function test_scanner_idempotency_prevents_duplicate_reminders()
    {
        // Ensure user settings are standard
        UserSetting::updateOrCreate(
            ['user_id' => $this->user->id],
            [
                'in_app_notifications' => true,
                'preferences' => [
                    'task_reminders' => true,
                    'quiet_hours_enabled' => false,
                ],
            ]
        );

        // Create a task due in 10 hours
        $task = Task::create([
            'user_id' => $this->user->id,
            'title' => 'Urgent Server Patch',
            'status' => 'in_progress',
            'priority' => 'urgent',
            'due_date' => Carbon::now('Asia/Jakarta')->addHours(10),
        ]);

        // First run generates reminder
        $count1 = $this->service->generateRemindersForUser($this->user);
        $this->assertEquals(1, $count1);

        // Second run immediately generates 0 reminders (idempotency prevents duplicate)
        $count2 = $this->service->generateRemindersForUser($this->user);
        $this->assertEquals(0, $count2);

        // Total notifications for user is exactly 1
        $totalNotifs = Notification::where('user_id', $this->user->id)->count();
        $this->assertEquals(1, $totalNotifs);
    }
}
