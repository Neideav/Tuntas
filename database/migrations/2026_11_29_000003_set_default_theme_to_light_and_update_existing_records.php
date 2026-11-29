<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Set all existing user settings to 'light' theme as the clean default.
     */
    public function up(): void
    {
        if (Schema::hasTable('user_settings')) {
            DB::table('user_settings')->update(['theme' => 'light']);
        }
    }

    public function down(): void
    {
    }
};
