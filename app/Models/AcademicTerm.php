<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademicTerm extends Model
{
    use HasFactory;

    protected $fillable = ['academic_year_id', 'semester', 'is_active'];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public function academicYear(): BelongsTo
    {
        return $this->belongsTo(AcademicYear::class);
    }

    public function classRecords(): HasMany
    {
        return $this->hasMany(ClassRecord::class);
    }

    public static function viewing(): ?self
    {
        $id = session('viewing_term_id');

        return ($id ? static::find($id) : null)
            ?? static::where('is_active', true)->first();
    }

    public function toOption(): array
    {
        $this->loadMissing('academicYear');

        return [
            'id' => $this->id,
            'semester' => $this->semester,
            'school_year' => $this->academicYear->year_start . '-' . $this->academicYear->year_end,
            'is_active' => $this->is_active,
        ];
    }
}