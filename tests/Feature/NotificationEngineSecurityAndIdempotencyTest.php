<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\User;
use App\Models\UserSetting;
use App\Services\NotificationService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class NotificationEngineSecurityAndIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    protected User $alice;
    protected User $bob;
    protected NotificationService $service;

    protected function setUp(): void
    {
        parent::setUp();

        $this->alice = User::factory()->create(['name' => 'Alice User', 'email' => 'alice@tuntas.test']);
        $this->bob = User::factory()->create(['name' => 'Bob User', 'email' => 'bob@tuntas.test']);
        $this->service = app(NotificationService::class);
    }

    /**
     * 1. Cross-user access and IDOR protection.
     */
    public function test_cross_user_access_and_idor_protection()
    {
        $notifAlice = Notification::create([
            'user_id' => $this->alice->id,
            'title' => 'Tugas Rahasia Alice',
            'message' => 'Konten rahasia proyek alice',
            'type' => 'task_assigned',
            'is_read' => false,
            'is_archived' => false,
        ]);

        // Bob cannot read Alice's notification
        $this->actingAs($this->bob, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifAlice->id}/read")
            ->assertStatus(403);

        // Bob cannot unread Alice's notification
        $this->actingAs($this->bob, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifAlice->id}/unread")
            ->assertStatus(403);

        // Bob cannot archive Alice's notification
        $this->actingAs($this->bob, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifAlice->id}/archive")
            ->assertStatus(403);

        // Bob cannot unarchive Alice's notification
        $this->actingAs($this->bob, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifAlice->id}/unarchive")
            ->assertStatus(403);

        // Bob cannot delete Alice's notification
        $this->actingAs($this->bob, 'sanctum')
            ->deleteJson("/api/v1/notifications/{$notifAlice->id}")
            ->assertStatus(403);

        // Bob bulk actions cannot affect Alice's notifications
        $this->actingAs($this->bob, 'sanctum')
            ->postJson('/api/v1/notifications/bulk-read', ['ids' => [$notifAlice->id]])
            ->assertStatus(200)
            ->assertJson(['affected' => 0]);

        $this->assertDatabaseHas('notifications', [
            'id' => $notifAlice->id,
            'is_read' => false,
        ]);
    }

    /**
     * 2. Atomic idempotency and race condition deduplication.
     */
    public function test_atomic_idempotency_and_windowed_deduplication()
    {
        $key = 'task.assigned.concurrency.test.' . uniqid();

        // 1st insert: success
        $n1 = $this->service->createIdempotent(
            userId: $this->alice->id,
            title: 'Initial Event',
            message: 'Event content',
            type: 'task_assigned',
            idempotencyKey: $key,
            dedupeWindowMinutes: 5
        );
        $this->assertNotNull($n1);

        // Immediate 2nd attempt with same key: rejected as duplicate (returns null)
        $n2 = $this->service->createIdempotent(
            userId: $this->alice->id,
            title: 'Duplicate Event',
            message: 'Event duplicate',
            type: 'task_assigned',
            idempotencyKey: $key,
            dedupeWindowMinutes: 5
        );
        $this->assertNull($n2);

        // Advance past 5-minute window (e.g. 10 minutes later)
        Carbon::setTestNow(Carbon::now()->addMinutes(10));

        // 3rd attempt after window expiration: allowed as legitimate new event
        $n3 = $this->service->createIdempotent(
            userId: $this->alice->id,
            title: 'New Event After Window',
            message: 'Event new window',
            type: 'task_assigned',
            idempotencyKey: $key,
            dedupeWindowMinutes: 5
        );
        $this->assertNotNull($n3);
        $this->assertNotEquals($n1->id, $n3->id);

        // Both records are preserved in database without destroying historical keys
        $this->assertNotNull($n1->fresh()->idempotency_key);
        $this->assertNotNull($n3->fresh()->idempotency_key);

        Carbon::setTestNow();
    }

    /**
     * 3. HTML sanitization on title and message.
     */
    public function test_html_executable_sanitization()
    {
        $res = $this->actingAs($this->alice, 'sanctum')
            ->postJson('/api/v1/notifications', [
                'title' => '<b>Bold Title</b><script>alert("xss")</script>',
                'message' => '<p>Paragraph</p><img src="x" onerror="stealCookie()">',
                'type' => 'system',
            ])
            ->assertStatus(201);

        $saved = Notification::find($res->json('data.id'));
        $this->assertStringNotContainsString('<script>', $saved->title);
        $this->assertStringNotContainsString('onerror=', $saved->message);
        $this->assertEquals('Bold Title', $saved->title);
        $this->assertEquals('Paragraph', $saved->message);
    }

    /**
     * 4. Action URL security validation.
     */
    public function test_action_url_security_validation()
    {
        // Malicious javascript: pseudo-protocol -> 422
        $this->actingAs($this->alice, 'sanctum')
            ->postJson('/api/v1/notifications', [
                'title' => 'XSS Link',
                'message' => 'Click me',
                'action_url' => 'javascript:alert(document.cookie)',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['action_url']);

        // Data: URI scheme -> 422
        $this->actingAs($this->alice, 'sanctum')
            ->postJson('/api/v1/notifications', [
                'title' => 'Data Link',
                'message' => 'Click me',
                'action_url' => 'data:text/html,<script>alert(1)</script>',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['action_url']);

        // External phishing URL -> 422
        $this->actingAs($this->alice, 'sanctum')
            ->postJson('/api/v1/notifications', [
                'title' => 'Phishing Link',
                'message' => 'Click me',
                'action_url' => 'https://phishing-site.com/steal-login',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['action_url']);

        // Protocol-relative URL -> 422
        $this->actingAs($this->alice, 'sanctum')
            ->postJson('/api/v1/notifications', [
                'title' => 'Protocol Relative',
                'message' => 'Click me',
                'action_url' => '//malicious.com',
            ])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['action_url']);

        // Valid internal relative path -> 201 Created
        $this->actingAs($this->alice, 'sanctum')
            ->postJson('/api/v1/notifications', [
                'title' => 'Valid Internal Link',
                'message' => 'Valid task link',
                'action_url' => '/tasks/42?tab=activity',
            ])
            ->assertStatus(201);
    }

    /**
     * 5. Notification preferences suppression.
     */
    public function test_notification_preference_suppression()
    {
        // User opts out of in_app_notifications
        UserSetting::updateOrCreate(
            ['user_id' => $this->alice->id],
            ['in_app_notifications' => false]
        );

        $notif = $this->service->createIdempotent(
            userId: $this->alice->id,
            title: 'Should be suppressed',
            message: 'In-app toggle is off',
            type: 'task_assigned'
        );
        $this->assertNull($notif);

        // Turn in_app back on, but turn off task_reminders
        UserSetting::updateOrCreate(
            ['user_id' => $this->alice->id],
            [
                'in_app_notifications' => true,
                'preferences' => ['task_reminders' => false],
            ]
        );

        $notifTask = $this->service->createIdempotent(
            userId: $this->alice->id,
            title: 'Task Assignment',
            message: 'Task assigned',
            type: 'task_assigned'
        );
        $this->assertNull($notifTask);

        // Unrelated category (e.g. system) is allowed
        $notifSystem = $this->service->createIdempotent(
            userId: $this->alice->id,
            title: 'System Alert',
            message: 'System upgrade',
            type: 'system'
        );
        $this->assertNotNull($notifSystem);
    }

    /**
     * 6. Comprehensive Quiet Hours matrix tests.
     */
    public function test_quiet_hours_exhaustive_matrix()
    {
        // Case A: Overnight 22:00 - 07:00
        $prefsA = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start'   => '22:00',
            'quiet_hours_end'     => '07:00',
            'timezone'            => 'UTC',
        ];
        $this->assertTrue($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 22:00:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 23:30:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 03:00:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 06:59:00', 'UTC')));
        $this->assertFalse($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 07:00:00', 'UTC')));
        $this->assertFalse($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 12:00:00', 'UTC')));
        $this->assertFalse($this->service->isQuietHours($prefsA, Carbon::parse('2026-11-29 21:59:00', 'UTC')));

        // Case B: Overnight 23:30 - 06:30
        $prefsB = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start'   => '23:30',
            'quiet_hours_end'     => '06:30',
            'timezone'            => 'UTC',
        ];
        $this->assertFalse($this->service->isQuietHours($prefsB, Carbon::parse('2026-11-29 23:29:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsB, Carbon::parse('2026-11-29 23:30:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsB, Carbon::parse('2026-11-29 02:00:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsB, Carbon::parse('2026-11-29 06:29:00', 'UTC')));
        $this->assertFalse($this->service->isQuietHours($prefsB, Carbon::parse('2026-11-29 06:30:00', 'UTC')));

        // Case C: Daytime 08:00 - 17:00
        $prefsC = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start'   => '08:00',
            'quiet_hours_end'     => '17:00',
            'timezone'            => 'UTC',
        ];
        $this->assertFalse($this->service->isQuietHours($prefsC, Carbon::parse('2026-11-29 07:59:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsC, Carbon::parse('2026-11-29 08:00:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsC, Carbon::parse('2026-11-29 12:00:00', 'UTC')));
        $this->assertTrue($this->service->isQuietHours($prefsC, Carbon::parse('2026-11-29 16:59:00', 'UTC')));
        $this->assertFalse($this->service->isQuietHours($prefsC, Carbon::parse('2026-11-29 17:00:00', 'UTC')));
        $this->assertFalse($this->service->isQuietHours($prefsC, Carbon::parse('2026-11-29 20:00:00', 'UTC')));

        // Case D: Disabled flag
        $prefsD = [
            'quiet_hours_enabled' => false,
            'quiet_hours_start'   => '22:00',
            'quiet_hours_end'     => '07:00',
        ];
        $this->assertFalse($this->service->isQuietHours($prefsD, Carbon::parse('2026-11-29 23:00:00', 'UTC')));

        // Case E: Start equals end (zero duration)
        $prefsE = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start'   => '22:00',
            'quiet_hours_end'     => '22:00',
        ];
        $this->assertFalse($this->service->isQuietHours($prefsE, Carbon::parse('2026-11-29 22:00:00', 'UTC')));

        // Case F: Invalid hour (25:00) or minute (12:60)
        $prefsF1 = ['quiet_hours_enabled' => true, 'quiet_hours_start' => '25:00', 'quiet_hours_end' => '07:00'];
        $this->assertFalse($this->service->isQuietHours($prefsF1, Carbon::parse('2026-11-29 02:00:00', 'UTC')));

        $prefsF2 = ['quiet_hours_enabled' => true, 'quiet_hours_start' => '22:00', 'quiet_hours_end' => '12:60'];
        $this->assertFalse($this->service->isQuietHours($prefsF2, Carbon::parse('2026-11-29 23:00:00', 'UTC')));

        // Case G: Timezone conversion handling (Asia/Jakarta is UTC+7)
        $prefsG = [
            'quiet_hours_enabled' => true,
            'quiet_hours_start'   => '22:00',
            'quiet_hours_end'     => '07:00',
            'timezone'            => 'Asia/Jakarta',
        ];
        // 15:30 UTC is 22:30 Jakarta time -> Inside quiet hours!
        $utcAt1530 = Carbon::parse('2026-11-29 15:30:00', 'UTC');
        $this->assertTrue($this->service->isQuietHours($prefsG, $utcAt1530));

        // 03:00 UTC is 10:00 Jakarta time -> Outside quiet hours!
        $utcAt0300 = Carbon::parse('2026-11-29 03:00:00', 'UTC');
        $this->assertFalse($this->service->isQuietHours($prefsG, $utcAt0300));
    }

    /**
     * 7. Non-unique database query exceptions are logged and rethrown.
     */
    public function test_non_unique_query_exceptions_are_rethrown()
    {
        // Invalid non-existent user_id violates foreign key constraint -> must throw QueryException, not return null!
        $this->expectException(\Illuminate\Database\QueryException::class);

        $this->service->createIdempotent(
            userId: 99999999, // Non-existent foreign key
            title: 'Invalid User Notification',
            message: 'Should fail with foreign key violation',
            type: 'system'
        );
    }
}
