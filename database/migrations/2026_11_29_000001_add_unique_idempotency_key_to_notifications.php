<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        if (Schema::hasTable('notifications')) {
            // Disambiguate legacy duplicate non-null keys without deleting any records
            $duplicates = DB::table('notifications')
                ->whereNotNull('idempotency_key')
                ->select('user_id', 'idempotency_key', DB::raw('COUNT(*) as cnt'), DB::raw('MIN(id) as keep_id'))
                ->groupBy('user_id', 'idempotency_key')
                ->having('cnt', '>', 1)
                ->get();

            foreach ($duplicates as $dup) {
                $extraIds = DB::table('notifications')
                    ->where('user_id', $dup->user_id)
                    ->where('idempotency_key', $dup->idempotency_key)
                    ->where('id', '!=', $dup->keep_id)
                    ->pluck('id');

                foreach ($extraIds as $extraId) {
                    DB::table('notifications')
                        ->where('id', $extraId)
                        ->update(['idempotency_key' => "{$dup->idempotency_key}:legacy-{$extraId}"]);
                }
            }

            // Create unique constraint declaratively; fails clearly if constraint cannot be applied
            if (!Schema::hasIndex('notifications', 'notifications_user_id_idempotency_key_unique')) {
                Schema::table('notifications', function (Blueprint $table) {
                    $table->unique(['user_id', 'idempotency_key'], 'notifications_user_id_idempotency_key_unique');
                });
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (Schema::hasTable('notifications')) {
            if (Schema::hasIndex('notifications', 'notifications_user_id_idempotency_key_unique')) {
                Schema::table('notifications', function (Blueprint $table) {
                    $table->dropUnique('notifications_user_id_idempotency_key_unique');
                });
            }
        }
    }
};
