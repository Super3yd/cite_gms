<?php

namespace App\Services;

use App\Models\ClassRecord;
use App\Models\Enrollment;
use Illuminate\Support\Collection;

class TermEditGuard
{
    public function __construct(private GradeComputationService $grades) {}

    public function termIsActive(ClassRecord $classRecord): bool
    {
        $classRecord->loadMissing('academicTerm');

        return (bool) $classRecord->academicTerm?->is_active;
    }

    public function isFailedOrInc(ClassRecord $classRecord, Enrollment $enrollment): bool
    {
        $prelim = $this->grades->periodGrade($classRecord, 'prelim', $enrollment);
        $midterm = $this->grades->periodGrade($classRecord, 'midterm', $enrollment);
        $finals = $this->grades->periodGrade($classRecord, 'finals', $enrollment);
        $overall = $this->grades->overallGrade($prelim, $midterm, $finals);

        $remarks = strtoupper((string) $this->grades->remarks($overall));

        return str_starts_with($remarks, 'FAIL') || str_starts_with($remarks, 'INC');
    }

    
    public function editableEnrollmentIds(ClassRecord $classRecord): Collection
    {
        $classRecord->loadMissing('enrollments');

        if ($this->termIsActive($classRecord)) {
            return $classRecord->enrollments->pluck('id');
        }

        return collect();
    }
}