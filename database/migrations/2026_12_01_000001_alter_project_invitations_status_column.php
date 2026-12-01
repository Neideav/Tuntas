<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Expand project_invitations.status on MySQL/MariaDB from legacy ENUM
     * ('pending','accepted','declined','expired') to VARCHAR(30) so
     * 'revoked' and 'exhausted' invitation states persist cleanly.
     */
    public function up(): void
    {
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::statement("ALTER TABLE project_invitations MODIFY COLUMN status VARCHAR(30) NOT NULL DEFAULT 'pending'");
        }
    }

    /**
     * Reverse only if all rows fit original ENUM values.
     */
    public function down(): void
    {
        if (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
            DB::statement("UPDATE project_invitations SET status = 'declined' WHERE status = 'revoked'");
            DB::statement("UPDATE project_invitations SET status = 'expired' WHERE status = 'exhausted'");
            DB::statement("ALTER TABLE project_invitations MODIFY COLUMN status ENUM('pending','accepted','declined','expired') NOT NULL DEFAULT 'pending'");
        }
    }
};
