<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    use HasFactory, Notifiable;

    protected $table = 'instructors';

    protected $fillable = [
        'name',
        'email',
        'recovery_email',
        'password',
        'role',
        'program',
        'is_active',
        'must_change_password',
        'faculty_id',
        'given_name',
        'middle_initial',
        'last_name',
        'extension_name',
        'avatar_path',
        'created_by_admin_id',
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
}