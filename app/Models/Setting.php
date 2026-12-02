<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Setting extends Model
{
    protected $fillable = [
        'college_dean', 'program_head', 'university_registrar', 'vp_academic_affairs', 'passing_grade',
    ];

    public static function current(): self
    {
        return static::firstOrCreate(['id' => 1]);
    }
}
