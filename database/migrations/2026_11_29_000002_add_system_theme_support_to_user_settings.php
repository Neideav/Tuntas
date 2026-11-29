<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * Ensure user_settings.theme safely supports 'system', 'light', 'dark', 'cyber'.
     */
    public function up(): void
    {
        if (Schema::hasTable('user_settings') && Schema::hasColumn('user_settings', 'theme')) {
            Schema::table('user_settings', function (Blueprint $table) {
                // Keep theme as string with default 'dark' to preserve legacy compatibility
                $table->string('theme', 50)->default('dark')->comment('Theme mode: light, dark, cyber, system')->change();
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
                $table->string('theme')->default('dark')->comment(null)->change();
            });
        }
    }
};
