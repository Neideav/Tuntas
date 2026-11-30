<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Str;

class ProjectInvitation extends Model
{
    use HasFactory;

    protected $fillable = [
        'project_id',
        'inviter_id',
        'invitation_method',
        'email',
        'role_id',
        'role',
        'token',
        'code',
        'max_uses',
        'current_uses',
        'message',
        'status',
        'expires_at',
        'revoked_at',
        'accepted_at',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
        'revoked_at' => 'datetime',
        'accepted_at' => 'datetime',
        'max_uses' => 'integer',
        'current_uses' => 'integer',
    ];

    protected static function booted(): void
    {
        static::creating(function ($invitation) {
            if (empty($invitation->token)) {
                $invitation->token = Str::random(64);
            }
            if (empty($invitation->invitation_method)) {
                $invitation->invitation_method = !empty($invitation->code) ? 'code' : (!empty($invitation->email) ? 'email' : 'link');
            }
            if ($invitation->invitation_method === 'code' && empty($invitation->code)) {
                $invitation->code = self::generateUniqueCode();
            }
            if (empty($invitation->expires_at)) {
                $invitation->expires_at = now()->addDays(7);
            }
        });
    }

    /**
     * Generate human-readable, non-ambiguous invitation code like TNT-7K9P-X2MW.
     */
    public static function generateUniqueCode(): string
    {
        // 32-char charset without confusing characters (0, O, 1, I, L)
        $charset = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
        $maxAttempts = 10;

        for ($i = 0; $i < $maxAttempts; $i++) {
            $part1 = '';
            $part2 = '';
            for ($j = 0; $j < 4; $j++) {
                $part1 .= $charset[random_int(0, strlen($charset) - 1)];
                $part2 .= $charset[random_int(0, strlen($charset) - 1)];
            }
            $candidate = "TNT-{$part1}-{$part2}";

            if (!self::where('code', $candidate)->exists()) {
                return $candidate;
            }
        }

        return 'TNT-' . strtoupper(Str::random(4)) . '-' . strtoupper(Str::random(4));
    }

    public function project()
    {
        return $this->belongsTo(Project::class);
    }

    public function inviter()
    {
        return $this->belongsTo(User::class, 'inviter_id');
    }

    public function projectRole()
    {
        return $this->belongsTo(ProjectRole::class, 'role_id');
    }

    public function isExpired(): bool
    {
        return $this->expires_at && $this->expires_at->isPast();
    }

    public function isRevoked(): bool
    {
        return $this->status === 'revoked' || $this->status === 'declined' || !is_null($this->revoked_at);
    }

    public function isExhausted(): bool
    {
        return $this->status === 'exhausted' || ($this->max_uses > 0 && $this->current_uses >= $this->max_uses);
    }

    public function canBeUsed(): bool
    {
        return !$this->isRevoked() && !$this->isExpired() && !$this->isExhausted();
    }
}
