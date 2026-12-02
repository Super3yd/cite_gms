<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Room extends Model
{
    protected $fillable = ['name', 'building', 'type', 'capacity', 'is_active'];

    protected $casts = ['is_active' => 'boolean', 'capacity' => 'integer'];
}