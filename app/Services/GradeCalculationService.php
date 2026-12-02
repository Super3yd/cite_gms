<?php

namespace App\Services;

use App\Models\ClassRecord;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\GradingComponent;
use App\Models\SystemSetting;

class GradeCalculationService
{
    public function transmute(?float $raw, float $maxScore, float $passingPercent, float $zeroEquivalent): ?float
    {
        if ($raw === null) {
            return null;
        }

        $passingScore = ceil($maxScore * ($passingPercent / 100));

        if ($raw < $passingScore) {
            if ($passingScore <= 0) {
                return $zeroEquivalent;
            }
            return round($zeroEquivalent + ((75 - $zeroEquivalent) * ($raw / $passingScore)), 4);
        }

        if ($maxScore <= $passingScore) {
            return 100.0;
        }

        return round(75 + (25 * (($raw - $passingScore) / ($maxScore - $passingScore))), 4);
    }

    public function componentAverage(GradingComponent $component, Enrollment $enrollment): ?float
    {
        $items = $component->items;

        if ($items->isEmpty()) {
            return null;
        }

        $values = [];
        $attendanceMap = $component->type === 'attendance'
            ? SystemSetting::current()->attendanceEquivalents()
            : null;

        foreach ($items as $item) {
            $grade = Grade::where('enrollment_id', $enrollment->id)
                ->where('grade_item_id', $item->id)
                ->first();

            if ($attendanceMap !== null) {
                $code = $grade?->attendance_code;

                if ($code === null) {
                    continue;
                }

                $values[] = $attendanceMap[$code] ?? 0.0;
                continue;
            }

            $raw = $grade?->raw_score;

            if ($raw === null) {
                continue;
            }

            $values[] = ($item->passing_percent !== null && $item->zero_equivalent !== null)
                ? $this->transmute((float) $raw, (float) $item->max_score, (float) $item->passing_percent, (float) $item->zero_equivalent)
                : (float) $raw;
        }

        return empty($values) ? null : array_sum($values) / count($values);
    }

    public function examResult(GradingComponent $examComponent, Enrollment $enrollment): array
    {
        $item = $examComponent->items->first();

        if (!$item) {
            return ['equivalent' => null, 'is_ne' => true];
        }

        $grade = Grade::where('enrollment_id', $enrollment->id)
            ->where('grade_item_id', $item->id)
            ->first();

        $raw = $grade?->raw_score;

        if ($raw === null) {
            return ['equivalent' => null, 'is_ne' => true];
        }

        $equivalent = $this->transmute(
            (float) $raw,
            (float) $item->max_score,
            (float) ($item->passing_percent ?? 50),
            (float) ($item->zero_equivalent ?? 65),
        );

        return ['equivalent' => $equivalent, 'is_ne' => false];
    }

    public function calculateTermGrade(ClassRecord $classRecord, string $period, Enrollment $enrollment): array
    {
        $components = GradingComponent::with('items')
            ->where('class_record_id', $classRecord->id)
            ->where('period', $period)
            ->where('enabled', true)
            ->get();

        $total = 0.0;

        foreach ($components as $component) {
            if ($component->type === 'exam') {
                $result = $this->examResult($component, $enrollment);

                if ($result['is_ne']) {
                    return ['grade' => null, 'status' => 'inc'];
                }

                $total += $result['equivalent'] * ((float) $component->weight_percent / 100);
                continue;
            }

            $average = $this->componentAverage($component, $enrollment) ?? 0.0;

            $total += $average * ((float) $component->weight_percent / 100);
        }

        return ['grade' => round($total, 4), 'status' => 'ok'];
    }

    public function calculateOverallGrade(ClassRecord $classRecord, Enrollment $enrollment): array
    {
        $periods = ['prelim', 'midterm', 'finals'];
        $termGrades = [];

        foreach ($periods as $period) {
            $result = $this->calculateTermGrade($classRecord, $period, $enrollment);

            if ($result['status'] === 'inc') {
                return ['overall' => null, 'status' => 'inc', 'terms' => null];
            }

            $termGrades[$period] = $result['grade'];
        }

        return [
            'overall' => round(array_sum($termGrades) / count($termGrades), 2),
            'status' => 'ok',
            'terms' => $termGrades,
        ];
    }

    public function remarks(?float $overall, string $status): string
    {
        if ($status === 'inc') {
            return 'INC';
        }

        $passingGrade = (float) SystemSetting::current()->passing_grade;

        return $overall >= $passingGrade ? 'PASSED' : 'FAILED';
    }
}
