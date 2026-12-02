<?php

namespace App\Http\Controllers\Concerns;

use App\Models\AcademicTerm;

trait HasTermsProp
{
    protected function termsProp(): array
    {
        $terms = AcademicTerm::with('academicYear')->orderByDesc('id')->get()->map(
            fn ($t) => [
                'id' => $t->id,
                'semester' => $t->semester,
                'school_year' => "{$t->academicYear->year_start}-{$t->academicYear->year_end}",
                'is_active' => $t->is_active,
            ]
        );
        $selectedTermId = $terms->firstWhere('is_active', true)['id'] ?? $terms->first()['id'] ?? null;

        return [$terms, $selectedTermId];
    }
}