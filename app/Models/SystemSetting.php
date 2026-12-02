<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SystemSetting extends Model
{
    protected $fillable = [
        'passing_grade',
        'attendance_present',
        'attendance_late',
        'attendance_excused',
        'attendance_absent',
    ];

    /** Singleton accessor — creates the default row on first use. */
    public static function current(): self
    {
        return static::first() ?? static::create([]);
    }

    public function attendanceEquivalents(): array
    {
        return [
            'P' => (float) $this->attendance_present,
            'L' => (float) $this->attendance_late,
            'E' => (float) $this->attendance_excused,
            'A' => (float) $this->attendance_absent,
        ];
    }
}