<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CurriculumSubject extends Model
{
    use HasFactory;

    protected $fillable = ['program_id', 'subject_id', 'year_level', 'semester'];

    public function program(): BelongsTo
    {
        return $this->belongsTo(Program::class);
    }

    public function subject(): BelongsTo
    {
        return $this->belongsTo(Subject::class);
    }

    /**
     * Subjects an instructor may pick from for a given program + term.
     * Usage: CurriculumSubject::forTerm($programId, $academicTerm)->with('subject')->get()
     */
    public function scopeForTerm($query, int $programId, string $semester)
    {
        return $query->where('program_id', $programId)->where('semester', $semester);
    }
}
