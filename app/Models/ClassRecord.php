<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class ClassRecord extends Model
{
    use HasFactory;

    protected $fillable = [
        'subject_id',
        'instructor_id',
        'academic_term_id',
        'program_id',
        'year',
        'block',
        'lecture_code',
        'lecture_days',
        'lecture_time',
        'lecture_room',
        'lab_code',
        'lab_days',
        'lab_time',
        'lab_room',
        'college_dean',
        'program_head',
        'university_registrar',
        'vp_academic_affairs',
        'color',
    ];

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    public function instructor(): BelongsTo
    {
        return $this->belongsTo(User::class, 'instructor_id');
    }

    public function academicTerm(): BelongsTo
    {
        return $this->belongsTo(AcademicTerm::class);
    }

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function enrollments(): HasMany
    {
        return $this->hasMany(Enrollment::class);
    }

    public function gradingComponents(): HasMany
    {
        return $this->hasMany(GradingComponent::class);
    }
}