<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        try {
            Schema::table('notifications', function (Blueprint $table) {
                $table->unique(['user_id', 'idempotency_key'], 'notifications_user_id_idempotency_key_unique');
            });
        } catch (\Throwable $e) {
            // Index may already exist or cannot be added if duplicates exist
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        try {
            Schema::table('notifications', function (Blueprint $table) {
                $table->dropUnique('notifications_user_id_idempotency_key_unique');
            });
        } catch (\Throwable $e) {
            // Silent fallback
        }
    }
};
