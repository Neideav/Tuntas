<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations to support Multi-Method Invitations:
     * 1. Invite by Email
     * 2. Invite by Link
     * 3. Invite by Code
     */
    public function up(): void
    {
        Schema::table('project_invitations', function (Blueprint $table) {
            if (!Schema::hasColumn('project_invitations', 'invitation_method')) {
                $table->string('invitation_method', 20)->default('email')->after('inviter_id');
            }
            if (!Schema::hasColumn('project_invitations', 'code')) {
                $table->string('code', 32)->nullable()->unique()->after('token');
            }
            if (!Schema::hasColumn('project_invitations', 'max_uses')) {
                $table->unsignedInteger('max_uses')->default(1)->after('code');
            }
            if (!Schema::hasColumn('project_invitations', 'current_uses')) {
                $table->unsignedInteger('current_uses')->default(0)->after('max_uses');
            }
            if (!Schema::hasColumn('project_invitations', 'message')) {
                $table->text('message')->nullable()->after('current_uses');
            }
            if (!Schema::hasColumn('project_invitations', 'revoked_at')) {
                $table->timestamp('revoked_at')->nullable()->after('expires_at');
            }
            if (!Schema::hasColumn('project_invitations', 'accepted_at')) {
                $table->timestamp('accepted_at')->nullable()->after('revoked_at');
            }
        });

        // Make email column nullable if possible for link and code invitations
        try {
            Schema::table('project_invitations', function (Blueprint $table) {
                $table->string('email')->nullable()->change();
            });
        } catch (\Throwable $e) {
            // SQLite or driver might handle nullable differently; catch gracefully
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('project_invitations', function (Blueprint $table) {
            $cols = ['invitation_method', 'code', 'max_uses', 'current_uses', 'message', 'revoked_at', 'accepted_at'];
            foreach ($cols as $col) {
                if (Schema::hasColumn('project_invitations', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
