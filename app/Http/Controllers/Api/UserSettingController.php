<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\UserSetting;
use Illuminate\Http\Request;

class UserSettingController extends Controller
{
    public function show(Request $request)
    {
        $settings = UserSetting::firstOrCreate([
            'user_id' => $request->user()->id,
        ], [
            'theme' => 'light',
            'email_notifications' => true,
            'in_app_notifications' => true,
            'timezone' => 'UTC',
        ]);

        return response()->json([
            'success' => true,
            'data' => $settings,
        ]);
    }

    public function update(Request $request)
    {
        $settings = UserSetting::firstOrCreate([
            'user_id' => $request->user()->id,
        ]);

        $validated = $request->validate([
            'name' => 'nullable|string|max:100',
            'theme' => 'nullable|string|in:light,dark',
            'email_notifications' => 'nullable|boolean',
            'in_app_notifications' => 'nullable|boolean',
            'daily_digest' => 'nullable|boolean',
            'timezone' => ['nullable', 'string', 'max:50', 'timezone:all'],
            'preferences' => 'nullable|array',
            'preferences.language' => 'nullable|string|in:en,id,ja,ko,zh-CN,es,fr,de,ar,pt',
            'preferences.language_mode' => 'nullable|string|in:auto,manual',
            'preferences.quiet_hours_start' => 'nullable|date_format:H:i',
            'preferences.quiet_hours_end' => 'nullable|date_format:H:i',
            'preferences.preferred_reminder_time' => 'nullable|date_format:H:i',
        ]);

        \Illuminate\Support\Facades\DB::transaction(function () use ($request, $settings, $validated) {
            if (isset($validated['name'])) {
                $request->user()->update(['name' => $validated['name']]);
            }
            if (isset($validated['timezone'])) {
                $request->user()->update(['timezone' => $validated['timezone']]);
            }

            $settingsUpdate = collect($validated)->except(['name'])->all();
            if (isset($validated['preferences'])) {
                $existing = is_array($settings->preferences) ? $settings->preferences : [];
                $settingsUpdate['preferences'] = array_merge($existing, $validated['preferences']);
            }
            if (!empty($settingsUpdate)) {
                $settings->update($settingsUpdate);
            }
        });

        return response()->json([
            'success' => true,
            'message' => 'Settings saved successfully.',
            'data' => $settings->fresh(),
        ]);
    }
}

