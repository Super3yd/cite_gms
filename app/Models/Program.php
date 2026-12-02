<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Program extends Model
{
    use HasFactory;

    protected $fillable = [
    'code',
    'name',
    'department',
    'code_pattern',
    'lecture_rooms',
    'lab_rooms',
    'lecture_times',
    'lab_times',
    'has_laboratory'
    ];

    protected $casts = [
        'lecture_rooms' => 'array',
        'lab_rooms' => 'array',
        'lecture_times' => 'array',
        'lab_times' => 'array',
        'has_laboratory' => 'boolean'
    ];

    public function curriculumSubjects(): HasMany
    {
        return $this->hasMany(CurriculumSubject::class);
    }

    public function classRecords(): HasMany
    {
        return $this->hasMany(ClassRecord::class);
    }
}