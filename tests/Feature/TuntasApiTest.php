<?php

namespace Tests\Feature;

use App\Models\Category;
use App\Models\Examination;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TuntasApiTest extends TestCase
{
    use RefreshDatabase;

    protected User $user;

    protected function setUp(): void
    {
        parent::setUp();
        $this->user = User::factory()->create([
            'email' => 'user@tuntas.test',
            'role' => 'student',
        ]);
    }

    public function test_api_health_check(): void
    {
        $response = $this->getJson('/api/v1/health');

        $response->assertStatus(200)
                 ->assertJson(['status' => 'ok']);
    }

    public function test_user_can_register(): void
    {
        $response = $this->postJson('/api/v1/auth/register', [
            'name' => 'Budi Santoso',
            'email' => 'budi@tuntas.test',
            'password' => 'SecurePass123!',
            'password_confirmation' => 'SecurePass123!',
        ]);

        $response->assertStatus(201)
                 ->assertJsonPath('success', true)
                 ->assertJsonStructure(['data' => ['user', 'token']]);
    }

    public function test_user_can_login(): void
    {
        $user = User::factory()->create([
            'email' => 'login@tuntas.test',
            'password' => bcrypt('Password123!'),
        ]);

        $response = $this->postJson('/api/v1/auth/login', [
            'email' => 'login@tuntas.test',
            'password' => 'Password123!',
        ]);

        $response->assertStatus(200)
                 ->assertJsonPath('success', true)
                 ->assertJsonStructure(['data' => ['token']]);
    }

    public function test_user_can_create_and_manage_tasks(): void
    {
        // 1. Create task
        $response = $this->actingAs($this->user)->postJson('/api/v1/tasks', [
            'title' => 'Selesaikan Bab 3 PostgreSQL',
            'description' => 'Membaca indexing dan VACUUM',
            'status' => 'todo',
            'priority' => 'high',
            'due_date' => now()->addDays(2)->toIso8601String(),
            'subtasks' => [
                ['title' => 'Baca dokumentasi'],
                ['title' => 'Coba EXPLAIN ANALYZE'],
            ],
        ]);

        $response->assertStatus(201)
                 ->assertJsonPath('success', true)
                 ->assertJsonPath('data.title', 'Selesaikan Bab 3 PostgreSQL');

        $taskId = $response->json('data.id');

        // 2. Toggle status
        $toggleResponse = $this->actingAs($this->user)->patchJson("/api/v1/tasks/{$taskId}/toggle");
        $toggleResponse->assertStatus(200)
                       ->assertJsonPath('data.status', 'completed');

        // 3. List tasks
        $listResponse = $this->actingAs($this->user)->getJson('/api/v1/tasks');
        $listResponse->assertStatus(200)
                     ->assertJsonPath('success', true);
    }

    public function test_user_can_manage_projects(): void
    {
        $response = $this->actingAs($this->user)->postJson('/api/v1/projects', [
            'title' => 'Redesign Platform Tuntas',
            'description' => 'Migrasi ke Next.js dan Laravel',
            'status' => 'in_progress',
            'priority' => 'urgent',
            'deadline' => now()->addMonth()->toDateString(),
        ]);

        $response->assertStatus(201)
                 ->assertJsonPath('success', true)
                 ->assertJsonPath('data.title', 'Redesign Platform Tuntas');
    }

    public function test_dedicated_examination_system(): void
    {
        // Test Dedicated Examination Subsystem
        $response = $this->actingAs($this->user)->postJson('/api/v1/examinations', [
            'title' => 'Sertifikasi AWS Cloud Practitioner',
            'subject' => 'Cloud Computing',
            'examination_date' => now()->addWeeks(2)->toDateString(),
            'duration_minutes' => 90,
            'passing_score' => 70,
            'status' => 'preparing',
            'preparations' => [
                ['title' => 'Mock Exam 1'],
                ['title' => 'Review IAM Policy'],
            ],
        ]);

        $response->assertStatus(201)
                 ->assertJsonPath('success', true)
                 ->assertJsonPath('data.subject', 'Cloud Computing');

        $examId = $response->json('data.id');

        // Verify exam details
        $showResponse = $this->actingAs($this->user)->getJson("/api/v1/examinations/{$examId}");
        $showResponse->assertStatus(200)
                     ->assertJsonPath('data.title', 'Sertifikasi AWS Cloud Practitioner');
    }

    public function test_dashboard_metrics_aggregation(): void
    {
        Task::factory()->create([
            'user_id' => $this->user->id,
            'title' => 'Task Test',
            'status' => 'completed',
            'completed_at' => now(),
        ]);

        $response = $this->actingAs($this->user)->getJson('/api/v1/dashboard');

        $response->assertStatus(200)
                 ->assertJsonPath('success', true)
                 ->assertJsonStructure([
                     'data' => [
                         'summary' => [
                             'total_tasks',
                             'completed_tasks',
                             'pending_tasks',
                             'completion_rate',
                         ],
                         'weekly_productivity',
                     ],
                 ]);
    }

    public function test_work_report_pdf_export_and_authorization(): void
    {
        $report = \App\Models\WorkReport::create([
            'user_id' => $this->user->id,
            'title' => 'Laporan Akhir Sprint 1',
            'summary' => 'Ringkasan pencapaian fitur baru dan perbaikan bug.',
            'content' => '<p>Seluruh tugas prioritas telah diselesaikan dengan sukses.</p>',
            'status' => \App\Models\WorkReport::STATUS_SUBMITTED,
            'context_type' => \App\Models\WorkReport::CONTEXT_WORKSPACE,
            'version' => 1,
            'metrics' => [
                'tugas_selesai' => 12,
                'jam_fokus' => 38,
            ],
        ]);

        // 1. Author can export PDF
        $response = $this->actingAs($this->user)->get('/api/v1/reports/' . $report->id . '/export-pdf');
        $response->assertStatus(200);
        $this->assertEquals('application/pdf', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('Laporan-laporan-akhir-sprint-1', $response->headers->get('Content-Disposition'));
        $this->assertStringStartsWith('%PDF-1.4', $response->getContent());

        // 2. Unauthorized user cannot export (IDOR Protection)
        $otherUser = User::factory()->create();
        $forbiddenResponse = $this->actingAs($otherUser)->get('/api/v1/reports/' . $report->id . '/export-pdf');
        $forbiddenResponse->assertStatus(403);

        // 3. Empty report cannot be exported (Validation)
        $emptyReport = \App\Models\WorkReport::create([
            'user_id' => $this->user->id,
            'title' => '',
            'summary' => '',
            'content' => '',
            'status' => \App\Models\WorkReport::STATUS_DRAFT,
            'context_type' => \App\Models\WorkReport::CONTEXT_WORKSPACE,
            'version' => 1,
        ]);
        $emptyResponse = $this->actingAs($this->user)->get('/api/v1/reports/' . $emptyReport->id . '/export-pdf');
        $emptyResponse->assertStatus(422);
    }

    public function test_analytics_csv_export(): void
    {
        Task::factory()->create([
            'user_id' => $this->user->id,
            'title' => 'Tugas Tabular CSV',
            'status' => 'completed',
        ]);

        $response = $this->actingAs($this->user)->get('/api/v1/analytics/export?type=tasks');
        $response->assertStatus(200);
        $this->assertStringContainsString('text/csv', $response->headers->get('Content-Type'));
        $this->assertStringContainsString('tuntas-tasks-report-', $response->headers->get('Content-Disposition'));
        $this->assertStringContainsString('Tugas Tabular CSV', $response->getContent());
    }

    public function test_calendar_events_aggregation_and_timezone_integrity(): void
    {
        $this->user->update(['timezone' => 'Asia/Jakarta']);

        Task::factory()->create([
            'user_id' => $this->user->id,
            'title' => 'Deadline Tugas Akhir',
            'due_date' => '2026-11-20 14:00:00',
        ]);

        Project::create([
            'user_id' => $this->user->id,
            'title' => 'Rilis Aplikasi V2',
            'deadline' => '2026-11-25',
            'status' => 'in_progress',
        ]);

        Examination::create([
            'user_id' => $this->user->id,
            'title' => 'Ujian Algoritma Lanjut',
            'subject' => 'Teknik Informatika',
            'examination_date' => '2026-11-28',
            'start_time' => '09:00:00',
            'duration_minutes' => 90,
            'status' => 'upcoming',
        ]);

        $response = $this->actingAs($this->user)->getJson('/api/v1/calendar?start=2026-11-01&end=2026-11-30');
        $response->assertStatus(200)
                 ->assertJsonPath('success', true);

        $events = $response->json('data');
        $this->assertNotEmpty($events);

        // Find Project event
        $projectEvent = collect($events)->firstWhere('type', 'project');
        $this->assertNotNull($projectEvent);
        $this->assertEquals('2026-11-25', $projectEvent['start']);

        // Find Exam event
        $examEvent = collect($events)->firstWhere('type', 'examination');
        $this->assertNotNull($examEvent);
        $this->assertStringContainsString('2026-11-28', $examEvent['start']);

        // Find Task event
        $taskEvent = collect($events)->firstWhere('type', 'task');
        $this->assertNotNull($taskEvent);
        $this->assertStringContainsString('2026-11-20', $taskEvent['start']);
    }
}

