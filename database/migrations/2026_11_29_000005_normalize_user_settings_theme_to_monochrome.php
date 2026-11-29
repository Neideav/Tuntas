<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * Safely normalize user_settings.theme to strictly monochrome ('light' or 'dark').
     * Valid user choices ('light' and 'dark') are preserved.
     * Legacy or deprecated values ('cyber', 'system', null, etc.) are safely normalized to 'light'.
     */
    public function up(): void
    {
        if (Schema::hasTable('user_settings') && Schema::hasColumn('user_settings', 'theme')) {
            // Normalize any legacy/invalid themes (cyber, system, etc.) to 'light' without overwriting valid 'dark' or 'light'
            DB::table('user_settings')
                ->whereNotIn('theme', ['light', 'dark'])
                ->orWhereNull('theme')
                ->update(['theme' => 'light']);

            Schema::table('user_settings', function (Blueprint $table) {
                $table->string('theme', 20)->default('light')->comment('Monochrome theme: light or dark')->change();
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('user_settings') && Schema::hasColumn('user_settings', 'theme')) {
            Schema::table('user_settings', function (Blueprint $table) {
                $table->string('theme', 50)->default('light')->comment(null)->change();
            });
        }
    }
};
