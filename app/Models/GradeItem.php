<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class GradeItem extends Model
{
   protected $fillable = [
    'grading_component_id',
    'name',
    'max_score',
    'passing_percent',
    'zero_equivalent',
];

    public function component(): BelongsTo
    {
        return $this->belongsTo(GradingComponent::class, 'grading_component_id');
    }

    public function grades(): HasMany
    {
        return $this->hasMany(Grade::class, 'grade_item_id');
    }
}