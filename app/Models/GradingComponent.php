<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GradingComponent extends Model
{
    use HasFactory;

    protected $fillable = [
        'class_record_id',
        'period',
        'type',
        'weight_percent',
        'passing_percent',
        'enabled',
        'inherited_from_class_record_id',
        'attendance_present',
        'attendance_late',
        'attendance_excused',
        'attendance_absent',
    ];

    public function classRecord(): BelongsTo
    {
        return $this->belongsTo(ClassRecord::class);
    }

    public function inheritedFrom(): BelongsTo
    {
        return $this->belongsTo(ClassRecord::class, 'inherited_from_class_record_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(GradeItem::class);
    }
}