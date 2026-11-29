<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Notification;
use App\Services\NotificationService;
use Carbon\Carbon;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    protected NotificationService $notificationService;

    public function __construct(NotificationService $notificationService)
    {
        $this->notificationService = $notificationService;
    }

    /**
     * List user notifications with filtering by type, read status, archive status, search, and category counts.
     */
    public function index(Request $request)
    {
        $userId = $request->user()->id;
        $query = Notification::where('user_id', $userId);

        // Filter by archive status (default to active non-archived notifications)
        if ($request->has('is_archived') && $request->is_archived !== 'all') {
            $isArchived = filter_var($request->is_archived, FILTER_VALIDATE_BOOLEAN);
            $query->where('is_archived', $isArchived);
        } elseif (!$request->has('is_archived')) {
            $query->where('is_archived', false);
        }

        // Filter by specific notification type or comma-separated types
        if ($request->filled('type') && $request->type !== 'all') {
            $types = array_filter(array_map('trim', explode(',', $request->type)));
            if (count($types) === 1) {
                $query->where('type', reset($types));
            } elseif (count($types) > 1) {
                $query->whereIn('type', $types);
            }
        }

        // Filter by read status
        if ($request->has('is_read') && $request->is_read !== 'all') {
            $isRead = filter_var($request->is_read, FILTER_VALIDATE_BOOLEAN);
            $query->where('is_read', $isRead);
        }

        // Search in title and message
        if ($request->filled('search')) {
            $search = trim($request->search);
            $query->where(function ($q) use ($search) {
                $q->where('title', 'like', "%{$search}%")
                  ->orWhere('message', 'like', "%{$search}%");
            });
        }

        $perPage = min(100, max(5, (int) $request->input('per_page', 25)));
        $notifications = $query->latest('id')->paginate($perPage);

        // Single aggregation query for unread, read, and archived counts (optimizes database I/O)
        $counts = Notification::where('user_id', $userId)
            ->selectRaw('
                COUNT(CASE WHEN is_archived = 0 AND is_read = 0 THEN 1 END) as unread_count,
                COUNT(CASE WHEN is_archived = 0 AND is_read = 1 THEN 1 END) as read_count,
                COUNT(CASE WHEN is_archived = 1 THEN 1 END) as archived_count
            ')
            ->first();

        $unreadCount = (int) ($counts->unread_count ?? 0);
        $readCount = (int) ($counts->read_count ?? 0);
        $archivedCount = (int) ($counts->archived_count ?? 0);

        $categoryCounts = Notification::where('user_id', $userId)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->selectRaw('type, count(*) as count')
            ->groupBy('type')
            ->pluck('count', 'type')
            ->all();

        return response()->json([
            'success' => true,
            'data' => $notifications->items(),
            'unread_count' => $unreadCount,
            'read_count' => $readCount,
            'archived_count' => $archivedCount,
            'category_counts' => $categoryCounts,
            'meta' => [
                'current_page' => $notifications->currentPage(),
                'last_page' => $notifications->lastPage(),
                'per_page' => $notifications->perPage(),
                'total' => $notifications->total(),
            ],
        ]);
    }

    /**
     * Sanitize user input by removing executable scripts/styles and stripping HTML tags.
     */
    protected function sanitizeText(string $input): string
    {
        $cleaned = preg_replace('/<(script|style)\b[^>]*>.*?<\/\1>/is', '', $input);
        return strip_tags(trim($cleaned ?? $input));
    }

    /**
     * Store a newly created notification.
     */
    public function store(Request $request)
    {
        $validated = $request->validate([
            'title' => 'required|string|max:255',
            'message' => 'required|string|max:2000',
            'type' => 'nullable|string|max:50|alpha_dash',
            'action_url' => [
                'nullable',
                'string',
                'max:255',
                function ($attribute, $value, $fail) {
                    if ($value !== null && $value !== '') {
                        $lower = strtolower(trim($value));
                        if (
                            str_starts_with($lower, 'javascript:') ||
                            str_starts_with($lower, 'data:') ||
                            str_starts_with($lower, 'vbscript:') ||
                            str_starts_with($lower, 'http://') ||
                            str_starts_with($lower, 'https://') ||
                            str_starts_with($lower, '//') ||
                            !str_starts_with($value, '/')
                        ) {
                            $fail('Action URL harus berupa path internal Tuntas yang valid (contoh: /tasks/1).');
                        }
                    }
                },
            ],
            'meta' => 'nullable|array|max:20',
        ]);

        $userId = $request->user()->id;
        $type = $validated['type'] ?? 'system';
        $actionUrl = $validated['action_url'] ?? null;
        $cleanTitle = $this->sanitizeText($validated['title']);
        $cleanMessage = $this->sanitizeText($validated['message']);

        // Duplicate prevention: avoid identical notification within the past 1 hour
        $recentDuplicate = Notification::where('user_id', $userId)
            ->where('title', $cleanTitle)
            ->where('type', $type)
            ->where('created_at', '>=', Carbon::now()->subHour())
            ->first();

        if ($recentDuplicate) {
            return response()->json([
                'success' => true,
                'message' => 'Identical notification was recently created',
                'data' => $recentDuplicate,
            ]);
        }

        $notification = Notification::create([
            'user_id' => $userId,
            'title' => $cleanTitle,
            'message' => $cleanMessage,
            'type' => $type,
            'action_url' => $actionUrl,
            'meta' => $validated['meta'] ?? null,
            'is_read' => false,
            'is_archived' => false,
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Notification created successfully',
            'data' => $notification,
        ], 201);
    }

    /**
     * Mark a specific notification as read.
     */
    public function markAsRead(Request $request, Notification $notification)
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $notification->update([
            'is_read' => true,
            'read_at' => Carbon::now(),
        ]);

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'data' => $notification,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Mark a specific notification as unread.
     */
    public function markAsUnread(Request $request, Notification $notification)
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $notification->update([
            'is_read' => false,
            'read_at' => null,
        ]);

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'data' => $notification,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Mark all user notifications as read.
     */
    public function markAllAsRead(Request $request)
    {
        Notification::where('user_id', $request->user()->id)
            ->where('is_read', false)
            ->update([
                'is_read' => true,
                'read_at' => Carbon::now(),
            ]);

        return response()->json([
            'success' => true,
            'message' => 'All notifications marked as read',
            'unread_count' => 0,
        ]);
    }

    /**
     * Bulk mark notifications as read.
     */
    public function bulkRead(Request $request)
    {
        $validated = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $count = Notification::where('user_id', $request->user()->id)
            ->whereIn('id', $validated['ids'])
            ->update([
                'is_read' => true,
                'read_at' => Carbon::now(),
            ]);

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'message' => "{$count} notifications marked as read",
            'affected' => $count,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Archive/dismiss a notification.
     */
    public function archive(Request $request, Notification $notification)
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $notification->update([
            'is_archived' => true,
            'archived_at' => Carbon::now(),
        ]);

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'message' => 'Notification archived',
            'data' => $notification,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Bulk archive notifications.
     */
    public function bulkArchive(Request $request)
    {
        $validated = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $count = Notification::where('user_id', $request->user()->id)
            ->whereIn('id', $validated['ids'])
            ->update([
                'is_archived' => true,
                'archived_at' => Carbon::now(),
            ]);

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'message' => "{$count} notifications archived",
            'affected' => $count,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Unarchive a notification.
     */
    public function unarchive(Request $request, Notification $notification)
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $notification->update([
            'is_archived' => false,
            'archived_at' => null,
        ]);

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'message' => 'Notification unarchived',
            'data' => $notification,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Delete a single notification.
     */
    public function destroy(Request $request, Notification $notification)
    {
        if ($notification->user_id !== $request->user()->id) {
            return response()->json(['success' => false, 'message' => 'Unauthorized'], 403);
        }

        $notification->delete();

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'message' => 'Notification deleted successfully',
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Bulk delete notifications.
     */
    public function bulkDelete(Request $request)
    {
        $validated = $request->validate([
            'ids' => 'required|array|min:1',
            'ids.*' => 'integer',
        ]);

        $count = Notification::where('user_id', $request->user()->id)
            ->whereIn('id', $validated['ids'])
            ->delete();

        $unreadCount = Notification::where('user_id', $request->user()->id)
            ->where('is_archived', false)
            ->where('is_read', false)
            ->count();

        return response()->json([
            'success' => true,
            'message' => "{$count} notifications deleted",
            'affected' => $count,
            'unread_count' => $unreadCount,
        ]);
    }

    /**
     * Get user notification preferences.
     */
    public function getPreferences(Request $request)
    {
        $prefs = $this->notificationService->getPreferences($request->user());

        return response()->json([
            'success' => true,
            'data' => $prefs,
        ]);
    }

    /**
     * Update user notification preferences.
     */
    public function updatePreferences(Request $request)
    {
        $validated = $request->validate([
            'email_notifications' => 'nullable|boolean',
            'in_app_notifications' => 'nullable|boolean',
            'daily_digest' => 'nullable|boolean',
            'timezone' => ['nullable', 'string', 'max:50', 'timezone:all'],
            'task_reminders' => 'nullable|boolean',
            'project_reminders' => 'nullable|boolean',
            'habit_reminders' => 'nullable|boolean',
            'goal_reminders' => 'nullable|boolean',
            'learning_reminders' => 'nullable|boolean',
            'exam_reminders' => 'nullable|boolean',
            'mention_notifications' => 'nullable|boolean',
            'report_notifications' => 'nullable|boolean',
            'note_notifications' => 'nullable|boolean',
            'quiet_hours_enabled' => 'nullable|boolean',
            'preferred_reminder_time' => ['nullable', 'date_format:H:i', 'regex:/^(?:[01]\d|2[0-3]):[0-5]\d$/'],
            'quiet_hours_start' => ['nullable', 'date_format:H:i', 'regex:/^(?:[01]\d|2[0-3]):[0-5]\d$/'],
            'quiet_hours_end' => ['nullable', 'date_format:H:i', 'regex:/^(?:[01]\d|2[0-3]):[0-5]\d$/'],
        ], [
            'timezone.timezone' => 'Zona waktu tidak valid. Gunakan format IANA yang valid (contoh: Asia/Jakarta).',
            'quiet_hours_start.date_format' => 'Format waktu mulai Jam Hening harus berupa JJ:MM (24 jam, 00:00 - 23:59).',
            'quiet_hours_start.regex' => 'Format waktu mulai Jam Hening harus berupa JJ:MM (24 jam, 00:00 - 23:59).',
            'quiet_hours_end.date_format' => 'Format waktu selesai Jam Hening harus berupa JJ:MM (24 jam, 00:00 - 23:59).',
            'quiet_hours_end.regex' => 'Format waktu selesai Jam Hening harus berupa JJ:MM (24 jam, 00:00 - 23:59).',
            'preferred_reminder_time.date_format' => 'Format Waktu Pengingat Utama harus berupa JJ:MM (24 jam, 00:00 - 23:59).',
            'preferred_reminder_time.regex' => 'Format Waktu Pengingat Utama harus berupa JJ:MM (24 jam, 00:00 - 23:59).',
        ]);

        if (
            !empty($validated['quiet_hours_start']) &&
            !empty($validated['quiet_hours_end']) &&
            $validated['quiet_hours_start'] === $validated['quiet_hours_end']
        ) {
            throw \Illuminate\Validation\ValidationException::withMessages([
                'quiet_hours_end' => ['Waktu selesai tidak boleh sama dengan waktu mulai jam hening.'],
            ]);
        }

        $updated = $this->notificationService->updatePreferences($request->user(), $validated);

        return response()->json([
            'success' => true,
            'message' => 'Notification preferences updated successfully',
            'data' => $updated,
        ]);
    }

    /**
     * Scan upcoming tasks, projects, habits, goals, and exams to generate reminders without duplicates.
     */
    public function generateDeadlineReminders(Request $request)
    {
        $created = $this->notificationService->generateRemindersForUser($request->user());

        return response()->json([
            'success' => true,
            'message' => "Generated {$created} new reminders",
            'data' => [
                'reminders_created' => $created,
            ],
        ]);
    }
}
