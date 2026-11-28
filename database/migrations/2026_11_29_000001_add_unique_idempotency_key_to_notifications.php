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
        if (Schema::hasTable('notifications')) {
            try {
                if (!Schema::hasIndex('notifications', 'notifications_user_id_idempotency_key_unique')) {
                    Schema::table('notifications', function (Blueprint $table) {
                        $table->unique(['user_id', 'idempotency_key'], 'notifications_user_id_idempotency_key_unique');
                    });
                }
            } catch (\Illuminate\Database\QueryException $e) {
                // Log query exception for auditability if index creation encounters duplicate keys
                \Illuminate\Support\Facades\Log::warning("Unique idempotency constraint skipped: " . $e->getMessage());
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('notifications')) {
            try {
                if (Schema::hasIndex('notifications', 'notifications_user_id_idempotency_key_unique')) {
                    Schema::table('notifications', function (Blueprint $table) {
                        $table->dropUnique('notifications_user_id_idempotency_key_unique');
                    });
                }
            } catch (\Illuminate\Database\QueryException $e) {
                \Illuminate\Support\Facades\Log::warning("Drop unique constraint skipped: " . $e->getMessage());
            }
        }
    }
};
