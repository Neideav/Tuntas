<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\User;
use App\Models\UserSetting;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\TransientToken;

class AuthController extends Controller
{
    /**
     * Register a new user and generate a Sanctum API token.
     */
    public function register(Request $request)
    {
        if ($request->has('email')) {
            $request->merge([
                'email' => User::normalizeEmail((string) $request->input('email')),
            ]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'required|email|max:255|unique:users,email',
            'password' => 'required|string|min:8|confirmed',
        ]);

        // Prevent case-variant duplicate registration even on legacy case-sensitive DB rows
        $normalizedEmail = User::normalizeEmail($validated['email']);
        if (User::whereRaw('LOWER(email) = ?', [$normalizedEmail])->exists()) {
            throw ValidationException::withMessages([
                'email' => ['Alamat email ini sudah terdaftar. Silakan masuk.'],
            ]);
        }

        $user = DB::transaction(function () use ($validated, $normalizedEmail) {
            $user = User::create([
                'name' => trim($validated['name']),
                'email' => $normalizedEmail,
                'password' => Hash::make($validated['password']),
                'timezone' => 'UTC',
            ]);

            $user->email_verified_at = now();
            // Role assigned explicitly, bukan via mass-assignment, untuk mencegah privilege escalation
            $user->role = 'student';
            $user->save();

            // Initialize default user settings atomically
            UserSetting::create([
                'user_id' => $user->id,
                'theme' => 'light',
                'email_notifications' => true,
                'in_app_notifications' => true,
                'timezone' => 'UTC',
            ]);

            return $user;
        });

        $deviceName = $this->resolveDeviceName($request);
        $token = $user->createToken($deviceName)->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Registrasi berhasil',
            'data' => [
                'user' => $user->load('settings'),
                'token' => $token,
                'token_type' => 'Bearer',
            ],
        ], 201);
    }

    /**
     * Authenticate user and issue Sanctum token.
     */
    public function login(Request $request)
    {
        if ($request->has('email')) {
            $request->merge([
                'email' => User::normalizeEmail((string) $request->input('email')),
            ]);
        }

        $credentials = $request->validate([
            'email' => 'required|email',
            'password' => 'required|string',
        ]);

        $normalizedEmail = User::normalizeEmail($credentials['email']);
        $user = User::where('email', $normalizedEmail)->first()
            ?? User::whereRaw('LOWER(email) = ?', [$normalizedEmail])->first();

        if (! $user) {
            throw ValidationException::withMessages([
                'email' => ['Email belum terdaftar. Silakan buat akun terlebih dahulu.'],
            ]);
        }

        if (! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'password' => ['Kata sandi yang Anda masukkan salah. Silakan coba lagi.'],
            ]);
        }

        $deviceName = $this->resolveDeviceName($request);
        $token = $user->createToken($deviceName)->plainTextToken;

        return response()->json([
            'success' => true,
            'message' => 'Login berhasil',
            'data' => [
                'user' => $user->load('settings'),
                'token' => $token,
                'token_type' => 'Bearer',
            ],
        ]);
    }

    /**
     * Terminate session and revoke current token.
     */
    public function logout(Request $request)
    {
        $token = $request->user()?->currentAccessToken();
        if ($token && !($token instanceof TransientToken) && method_exists($token, 'delete')) {
            $token->delete();
        }

        return response()->json([
            'success' => true,
            'message' => 'Logout berhasil',
        ]);
    }

    /**
     * Get the authenticated user profile.
     */
    public function me(Request $request)
    {
        return response()->json([
            'success' => true,
            'data' => $request->user()->load('settings'),
        ]);
    }

    /**
     * Update user profile information.
     */
    public function updateProfile(Request $request)
    {
        $user = $request->user();

        if ($request->filled('email')) {
            $request->merge([
                'email' => User::normalizeEmail((string) $request->input('email')),
            ]);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:100',
            'email' => 'nullable|email|max:255|unique:users,email,' . $user->id,
            'timezone' => ['nullable', 'string', 'max:50', 'timezone:all'],
            'avatar' => 'nullable|url|max:500',
            'theme' => 'nullable|string|in:light,dark',
            'email_notifications' => 'nullable|boolean',
            'in_app_notifications' => 'nullable|boolean',
            'daily_digest' => 'nullable|boolean',
            'preferences' => 'nullable|array',
            'preferences.quiet_hours_start' => 'nullable|date_format:H:i',
            'preferences.quiet_hours_end' => 'nullable|date_format:H:i',
            'preferences.preferred_reminder_time' => 'nullable|date_format:H:i',
        ], [
            'email.unique' => 'Alamat email ini sudah terdaftar pada akun lain.',
            'timezone.timezone' => 'Zona waktu tidak valid. Gunakan format IANA yang valid (contoh: Asia/Jakarta).',
        ]);

        \Illuminate\Support\Facades\DB::transaction(function () use ($user, $validated) {
            $userProfileData = array_filter([
                'name' => $validated['name'],
                'email' => $validated['email'] ?? null,
                'timezone' => $validated['timezone'] ?? null,
                'avatar' => array_key_exists('avatar', $validated) ? $validated['avatar'] : null,
            ], fn($v) => !is_null($v));

            $user->update($userProfileData);

            // Sync user settings atomically
            $settingsData = [];
            if (isset($validated['timezone'])) $settingsData['timezone'] = $validated['timezone'];
            if (isset($validated['theme'])) $settingsData['theme'] = $validated['theme'];
            if (isset($validated['email_notifications'])) $settingsData['email_notifications'] = $validated['email_notifications'];
            if (isset($validated['in_app_notifications'])) $settingsData['in_app_notifications'] = $validated['in_app_notifications'];
            if (isset($validated['daily_digest'])) $settingsData['daily_digest'] = $validated['daily_digest'];
            if (isset($validated['preferences'])) {
                $existingSetting = $user->settings;
                $existing = ($existingSetting && is_array($existingSetting->preferences)) ? $existingSetting->preferences : [];
                $settingsData['preferences'] = array_merge($existing, $validated['preferences']);
            }

            if (!empty($settingsData)) {
                UserSetting::updateOrCreate(['user_id' => $user->id], $settingsData);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Profil berhasil diperbarui',
            'data' => $user->fresh(),
        ]);
    }

    /**
     * Upload and update user profile avatar with strict validation and sanitization.
     */
    public function uploadAvatar(Request $request)
    {
        $request->validate([
            'avatar' => [
                'required',
                'file',
                'image',
                'mimes:jpeg,png,jpg,webp',
                'mimetypes:image/jpeg,image/png,image/webp',
                'max:2048', // 2MB max
            ],
        ], [
            'avatar.required' => 'Berkas gambar avatar harus dipilih.',
            'avatar.image' => 'Berkas harus berupa gambar valid.',
            'avatar.mimes' => 'Format gambar yang diizinkan hanya JPEG, PNG, JPG, dan WebP.',
            'avatar.mimetypes' => 'Format MIME gambar tidak valid atau tidak aman.',
            'avatar.max' => 'Ukuran gambar avatar maksimal adalah 2MB.',
        ]);

        $user = $request->user();
        $file = $request->file('avatar');

        // Delete previous avatar file from public storage if it was stored locally
        if ($user->avatar && str_starts_with($user->avatar, '/storage/avatars/')) {
            $oldPath = str_replace('/storage/', '', $user->avatar);
            if (Storage::disk('public')->exists($oldPath)) {
                Storage::disk('public')->delete($oldPath);
            }
        }

        // Generate safe unique filename
        $extension = strtolower($file->getClientOriginalExtension() ?: 'webp');
        if (in_array($extension, ['php', 'phtml', 'html', 'svg', 'sh', 'exe', 'js', 'phar'])) {
            throw ValidationException::withMessages([
                'avatar' => ['Ekstensi berkas tidak diizinkan untuk alasan keamanan.'],
            ]);
        }

        $filename = 'avatar_' . $user->id . '_' . Str::random(24) . '.' . $extension;
        $path = $file->storeAs('avatars', $filename, 'public');
        $avatarUrl = '/storage/' . $path;

        $user->update(['avatar' => $avatarUrl]);

        return response()->json([
            'success' => true,
            'message' => 'Foto profil berhasil diperbarui',
            'data' => [
                'avatar' => $avatarUrl,
                'user' => $user->fresh(),
            ],
        ]);
    }

    /**
     * Delete user profile avatar safely.
     */
    public function deleteAvatar(Request $request)
    {
        $user = $request->user();

        if ($user->avatar) {
            if (str_starts_with($user->avatar, '/storage/avatars/')) {
                $oldPath = str_replace('/storage/', '', $user->avatar);
                if (Storage::disk('public')->exists($oldPath)) {
                    Storage::disk('public')->delete($oldPath);
                }
            }
            $user->update(['avatar' => null]);
        }

        return response()->json([
            'success' => true,
            'message' => 'Foto profil berhasil dihapus',
            'data' => [
                'avatar' => null,
                'user' => $user->fresh(),
            ],
        ]);
    }

    /**
     * Get active tokens/sessions for the authenticated user.
     */
    public function tokens(Request $request)
    {
        $currentTokenId = $request->user()->currentAccessToken()?->id;

        $tokens = $request->user()->tokens()
            ->orderByDesc('last_used_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(function ($token) use ($currentTokenId) {
                return [
                    'id' => $token->id,
                    'name' => $token->name ?: 'Browser Session',
                    'last_used_at' => $token->last_used_at ? $token->last_used_at->toIso8601String() : null,
                    'created_at' => $token->created_at ? $token->created_at->toIso8601String() : null,
                    'is_current' => $currentTokenId !== null && (int) $token->id === (int) $currentTokenId,
                ];
            });

        return response()->json([
            'success' => true,
            'data' => $tokens,
        ]);
    }

    /**
     * Revoke a specific token/session.
     */
    public function revokeToken(Request $request, $id)
    {
        $token = $request->user()->tokens()->where('id', $id)->first();

        if (! $token) {
            return response()->json([
                'success' => false,
                'message' => 'Sesi tidak ditemukan atau Anda tidak memiliki akses.',
            ], 404);
        }

        $currentTokenId = $request->user()->currentAccessToken()?->id;
        $isCurrent = $currentTokenId !== null && (int) $token->id === (int) $currentTokenId;

        $token->delete();

        return response()->json([
            'success' => true,
            'message' => $isCurrent ? 'Sesi saat ini berhasil diakhiri' : 'Sesi berhasil dicabut',
            'is_current' => $isCurrent,
        ]);
    }

    /**
     * Revoke all tokens/sessions except the current one.
     */
    public function revokeOtherTokens(Request $request)
    {
        $currentToken = $request->user()->currentAccessToken();
        $count = 0;

        if ($currentToken) {
            $count = $request->user()->tokens()->where('id', '!=', $currentToken->id)->delete();
        } else {
            $count = $request->user()->tokens()->delete();
        }

        return response()->json([
            'success' => true,
            'message' => "Berhasil mengeluarkan {$count} sesi lainnya.",
            'revoked_count' => $count,
        ]);
    }

    /**
     * Update user password.
     */
    public function updatePassword(Request $request)
    {
        $user = $request->user();

        $validated = $request->validate([
            'current_password' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
            'logout_other_devices' => 'nullable|boolean',
        ], [
            'current_password.required' => 'Kata sandi saat ini wajib diisi.',
            'password.required' => 'Kata sandi baru wajib diisi.',
            'password.min' => 'Kata sandi baru minimal harus 8 karakter.',
            'password.confirmed' => 'Konfirmasi kata sandi baru tidak cocok.',
        ]);

        if (! Hash::check($validated['current_password'], $user->password)) {
            throw ValidationException::withMessages([
                'current_password' => ['Kata sandi saat ini tidak cocok.'],
            ]);
        }

        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        if (!empty($validated['logout_other_devices'])) {
            $currentTokenId = $request->user()->currentAccessToken()?->id;
            if ($currentTokenId) {
                $request->user()->tokens()->where('id', '!=', $currentTokenId)->delete();
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Kata sandi berhasil diperbarui',
        ]);
    }

    /**
     * Resolve descriptive device name from request or User-Agent.
     */
    protected function resolveDeviceName(Request $request): string
    {
        if ($request->filled('device_name')) {
            return substr(strip_tags($request->input('device_name')), 0, 100);
        }

        $ua = $request->header('User-Agent', '');
        $platform = 'Desktop';
        if (preg_match('/windows|win32/i', $ua)) $platform = 'Windows';
        elseif (preg_match('/macintosh|mac os x/i', $ua)) $platform = 'macOS';
        elseif (preg_match('/linux/i', $ua)) $platform = 'Linux';
        elseif (preg_match('/android/i', $ua)) $platform = 'Android';
        elseif (preg_match('/iphone|ipad|ipod/i', $ua)) $platform = 'iOS';

        $browser = 'Web Browser';
        if (preg_match('/edg/i', $ua)) $browser = 'Edge';
        elseif (preg_match('/chrome|crios/i', $ua)) $browser = 'Chrome';
        elseif (preg_match('/firefox|fxios/i', $ua)) $browser = 'Firefox';
        elseif (preg_match('/safari/i', $ua)) $browser = 'Safari';

        return "{$browser} on {$platform}";
    }

    /**
     * Send password recovery link/token.
     */
    public function forgotPassword(Request $request)
    {
        if ($request->has('email')) {
            $request->merge([
                'email' => User::normalizeEmail((string) $request->input('email')),
            ]);
        }

        $validated = $request->validate([
            'email' => 'required|email|exists:users,email',
        ], [
            'email.exists' => 'Email belum terdaftar di sistem kami.',
        ]);

        $normalizedEmail = User::normalizeEmail($validated['email']);
        $user = User::where('email', $normalizedEmail)->firstOrFail();

        // Generate cryptographically secure token
        $plainToken = Str::random(64);

        // Store hashed token in password_reset_tokens table
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            [
                'token' => Hash::make($plainToken),
                'created_at' => Carbon::now(),
            ]
        );

        Log::info("Password reset token requested for user ID [{$user->id}]");

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'auth.forgot_password_requested',
            'auditable_type' => User::class,
            'auditable_id' => $user->id,
            'payload' => ['email' => $user->email],
            'created_at' => now(),
        ]);

        $response = [
            'success' => true,
            'message' => 'Jika email terdaftar, tautan pemulihan kata sandi telah dikirim.',
        ];

        // SECURITY: Never expose plaintext reset tokens in HTTP responses in production.
        if (!app()->isProduction() && (app()->runningUnitTests() || (bool) config('app.debug'))) {
            $response['data'] = [
                'reset_token' => $plainToken,
            ];
        }

        return response()->json($response);
    }

    /**
     * Reset user password using valid token.
     */
    public function resetPassword(Request $request)
    {
        if ($request->has('email')) {
            $request->merge([
                'email' => User::normalizeEmail((string) $request->input('email')),
            ]);
        }

        $validated = $request->validate([
            'email' => 'required|email|exists:users,email',
            'token' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $normalizedEmail = User::normalizeEmail($validated['email']);
        $user = User::where('email', $normalizedEmail)->firstOrFail();

        $record = DB::table('password_reset_tokens')->where('email', $user->email)->first();

        if (! $record) {
            throw ValidationException::withMessages([
                'token' => ['Token pemulihan kata sandi tidak valid atau belum pernah diajukan.'],
            ]);
        }

        // Expiration check (60 minutes)
        if (Carbon::parse($record->created_at)->addMinutes(60)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $user->email)->delete();
            throw ValidationException::withMessages([
                'token' => ['Token pemulihan kata sandi telah kedaluwarsa. Silakan ajukan ulang.'],
            ]);
        }

        // Verify token match
        if (! Hash::check($validated['token'], $record->token)) {
            throw ValidationException::withMessages([
                'token' => ['Token pemulihan kata sandi tidak sesuai.'],
            ]);
        }

        // Update password
        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        // Invalidate used reset token
        DB::table('password_reset_tokens')->where('email', $user->email)->delete();

        // Revoke all existing Sanctum session tokens for security
        $user->tokens()->delete();

        AuditLog::create([
            'user_id' => $user->id,
            'action' => 'auth.password_reset_completed',
            'auditable_type' => User::class,
            'auditable_id' => $user->id,
            'payload' => ['email' => $user->email],
            'created_at' => now(),
        ]);

        return response()->json([
            'success' => true,
            'message' => 'Kata sandi Anda berhasil diperbarui. Silakan masuk menggunakan kata sandi baru.',
        ]);
    }
}

