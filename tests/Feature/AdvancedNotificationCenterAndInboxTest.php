<?php

namespace Tests\Feature;

use App\Models\Notification;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AdvancedNotificationCenterAndInboxTest extends TestCase
{
    use RefreshDatabase;

    protected User $userA;
    protected User $userB;

    protected function setUp(): void
    {
        parent::setUp();

        $this->userA = User::factory()->create([
            'email' => 'user.a@tuntas.test',
            'name' => 'User Alpha',
        ]);

        $this->userB = User::factory()->create([
            'email' => 'user.b@tuntas.test',
            'name' => 'User Beta',
        ]);
    }

    /**
     * Test notification ownership and unauthorized access rejection.
     */
    public function test_notification_ownership_and_isolation()
    {
        $notifA = Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Tugas Milik Alpha',
            'message' => 'Detail tugas alpha',
            'type' => 'task_assigned',
            'is_read' => false,
            'is_archived' => false,
        ]);

        $notifB = Notification::create([
            'user_id' => $this->userB->id,
            'title' => 'Tugas Milik Beta',
            'message' => 'Detail tugas beta',
            'type' => 'task_assigned',
            'is_read' => false,
            'is_archived' => false,
        ]);

        // User A cannot read User B's notification
        $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifB->id}/read")
            ->assertStatus(403);

        // User A cannot unread User B's notification
        $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifB->id}/unread")
            ->assertStatus(403);

        // User A cannot archive User B's notification
        $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifB->id}/archive")
            ->assertStatus(403);

        // User A cannot unarchive User B's notification
        $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notifB->id}/unarchive")
            ->assertStatus(403);

        // User A cannot delete User B's notification
        $this->actingAs($this->userA, 'sanctum')
            ->deleteJson("/api/v1/notifications/{$notifB->id}")
            ->assertStatus(403);

        // User A's list only contains User A's notifications
        $listRes = $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications')
            ->assertStatus(200);

        $ids = collect($listRes->json('data'))->pluck('id');
        $this->assertTrue($ids->contains($notifA->id));
        $this->assertFalse($ids->contains($notifB->id));
    }

    /**
     * Test single notification read and unread toggle lifecycle.
     */
    public function test_read_and_unread_lifecycle()
    {
        $notif = Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Undangan Proyek Desain',
            'message' => 'Anda diundang ke proyek desain sistem',
            'type' => 'project_invitation',
            'is_read' => false,
            'is_archived' => false,
        ]);

        // Mark as read
        $readRes = $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notif->id}/read")
            ->assertStatus(200);

        $this->assertTrue($readRes->json('data.is_read'));
        $this->assertNotNull($readRes->json('data.read_at'));
        $this->assertDatabaseHas('notifications', [
            'id' => $notif->id,
            'is_read' => true,
        ]);

        // Mark as unread
        $unreadRes = $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notif->id}/unread")
            ->assertStatus(200);

        $this->assertFalse($unreadRes->json('data.is_read'));
        $this->assertNull($unreadRes->json('data.read_at'));
        $this->assertDatabaseHas('notifications', [
            'id' => $notif->id,
            'is_read' => false,
            'read_at' => null,
        ]);
    }

    /**
     * Test archive and unarchive lifecycle.
     */
    public function test_archive_and_unarchive_lifecycle()
    {
        $notif = Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Laporan Mingguan Disetujui',
            'message' => 'Laporan sprint 4 Anda telah disetujui',
            'type' => 'report_approved',
            'is_read' => true,
            'is_archived' => false,
        ]);

        // Archive
        $archRes = $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notif->id}/archive")
            ->assertStatus(200);

        $this->assertTrue($archRes->json('data.is_archived'));
        $this->assertNotNull($archRes->json('data.archived_at'));

        // Non-archived query does not return it
        $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications')
            ->assertJsonMissing(['id' => $notif->id]);

        // Archived query returns it
        $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications?is_archived=true')
            ->assertJsonFragment(['id' => $notif->id]);

        // Unarchive
        $unarchRes = $this->actingAs($this->userA, 'sanctum')
            ->patchJson("/api/v1/notifications/{$notif->id}/unarchive")
            ->assertStatus(200);

        $this->assertFalse($unarchRes->json('data.is_archived'));
        $this->assertNull($unarchRes->json('data.archived_at'));
    }

    /**
     * Test bulk actions: bulk read, bulk archive, bulk delete.
     */
    public function test_bulk_read_archive_and_delete()
    {
        $n1 = Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Item 1',
            'message' => 'Msg 1',
            'type' => 'task_assigned',
            'is_read' => false,
            'is_archived' => false,
        ]);

        $n2 = Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Item 2',
            'message' => 'Msg 2',
            'type' => 'habit',
            'is_read' => false,
            'is_archived' => false,
        ]);

        $n3 = Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Item 3',
            'message' => 'Msg 3',
            'type' => 'goal',
            'is_read' => false,
            'is_archived' => false,
        ]);

        $foreignNotif = Notification::create([
            'user_id' => $this->userB->id,
            'title' => 'Foreign',
            'message' => 'Foreign msg',
            'type' => 'system',
            'is_read' => false,
            'is_archived' => false,
        ]);

        // 1. Bulk Read
        $bulkReadRes = $this->actingAs($this->userA, 'sanctum')
            ->postJson('/api/v1/notifications/bulk-read', [
                'ids' => [$n1->id, $n2->id, $foreignNotif->id],
            ])
            ->assertStatus(200);

        // Only userA's 2 notifications are affected, foreign is untouched
        $this->assertEquals(2, $bulkReadRes->json('affected'));
        $this->assertDatabaseHas('notifications', ['id' => $n1->id, 'is_read' => true]);
        $this->assertDatabaseHas('notifications', ['id' => $n2->id, 'is_read' => true]);
        $this->assertDatabaseHas('notifications', ['id' => $foreignNotif->id, 'is_read' => false]);

        // 2. Bulk Archive
        $bulkArchRes = $this->actingAs($this->userA, 'sanctum')
            ->postJson('/api/v1/notifications/bulk-archive', [
                'ids' => [$n1->id, $n2->id],
            ])
            ->assertStatus(200);

        $this->assertEquals(2, $bulkArchRes->json('affected'));
        $this->assertDatabaseHas('notifications', ['id' => $n1->id, 'is_archived' => true]);

        // 3. Bulk Delete
        $bulkDelRes = $this->actingAs($this->userA, 'sanctum')
            ->postJson('/api/v1/notifications/bulk-delete', [
                'ids' => [$n1->id, $n3->id],
            ])
            ->assertStatus(200);

        $this->assertEquals(2, $bulkDelRes->json('affected'));
        $this->assertDatabaseMissing('notifications', ['id' => $n1->id]);
        $this->assertDatabaseMissing('notifications', ['id' => $n3->id]);
        $this->assertDatabaseHas('notifications', ['id' => $n2->id]);
    }

    /**
     * Test search, filtering, and pagination.
     */
    public function test_search_filter_and_pagination()
    {
        for ($i = 1; $i <= 15; $i++) {
            Notification::create([
                'user_id' => $this->userA->id,
                'title' => "Ujian Sertifikasi Cloud #{$i}",
                'message' => "Deskripsi jadwal ujian cloud nomor {$i}",
                'type' => $i % 2 === 0 ? 'exam' : 'learning',
                'is_read' => $i <= 5,
                'is_archived' => false,
            ]);
        }

        Notification::create([
            'user_id' => $this->userA->id,
            'title' => 'Pembayaran Berlangganan Berhasil',
            'message' => 'Faktur tagihan #999 telah diproses',
            'type' => 'system',
            'is_read' => false,
            'is_archived' => false,
        ]);

        // 1. Search keyword
        $searchRes = $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications?search=Sertifikasi')
            ->assertStatus(200);

        $this->assertCount(15, $searchRes->json('data'));

        $searchSpecific = $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications?search=Faktur')
            ->assertStatus(200);

        $this->assertCount(1, $searchSpecific->json('data'));
        $this->assertEquals('Pembayaran Berlangganan Berhasil', $searchSpecific->json('data.0.title'));

        // 2. Type filter
        $typeRes = $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications?type=exam')
            ->assertStatus(200);

        $this->assertEquals(7, count($typeRes->json('data')));

        // 3. Pagination
        $page1Res = $this->actingAs($this->userA, 'sanctum')
            ->getJson('/api/v1/notifications?per_page=5&page=1')
            ->assertStatus(200);

        $this->assertCount(5, $page1Res->json('data'));
        $this->assertEquals(1, $page1Res->json('meta.current_page'));
        $this->assertEquals(5, $page1Res->json('meta.per_page'));
        $this->assertEquals(16, $page1Res->json('meta.total'));
    }

    /**
     * Test unauthenticated access returns 401.
     */
    public function test_unauthenticated_access_is_rejected()
    {
        $this->getJson('/api/v1/notifications')->assertStatus(401);
        $this->postJson('/api/v1/notifications/bulk-read', ['ids' => [1]])->assertStatus(401);
        $this->postJson('/api/v1/notifications/bulk-archive', ['ids' => [1]])->assertStatus(401);
        $this->postJson('/api/v1/notifications/bulk-delete', ['ids' => [1]])->assertStatus(401);
    }
}
