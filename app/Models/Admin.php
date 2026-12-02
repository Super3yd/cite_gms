<?php

namespace App\Models;

use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\DB;

class Admin extends Authenticatable
{
    use Notifiable;

    protected $table = 'admins';

    protected $fillable = [
        'name',
        'email',
        'role',
        'program_id',
        'password',
        'is_active',
        'must_change_password',
        'created_by_admin_id',
        'email_verified_at',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
        ];
    }

    public function isSuperAdmin(): bool
    {
        return $this->role === 'super_admin';
    }

    public function isProgramHead(): bool
    {
        return $this->role === 'program_head';
    }

    public function isSecretary(): bool
    {
        return $this->role === 'secretary';
    }

    public function programCode(): ?string
    {
        if (! $this->program_id) {
            return null;
        }

        $code = DB::table('programs')->where('id', $this->program_id)->value('code');

        return $code ? strtoupper($code) : null;
    }

    public function canEditProgram(string $code): bool
    {
        if ($this->isSuperAdmin()) {
            return true;
        }

        return $this->isProgramHead() && $this->programCode() === strtoupper($code);
    }
}