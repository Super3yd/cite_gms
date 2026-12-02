<?php

namespace App\Services;

use App\Models\ClassRecord;
use App\Models\Enrollment;
use App\Models\GradingComponent;
use App\Models\Setting;

class GradeComputationService
{
    public function transmute(?float $rawScore, int $maxScore, int $passingPercent, int $zeroEquivalent = 60): ?float
    {
        if ($rawScore === null || $maxScore <= 0) {
            return null;
        }

        $passingScore = (int) ceil($maxScore * ($passingPercent / 100));
        $rawPercent = ($rawScore / $maxScore) * 100;
        $passingPercentF = (float) $passingPercent;

        if ($rawScore >= $passingScore) {
            if ($passingPercentF >= 100) {
                return 100.0;
            }

            return round(75 + (($rawPercent - $passingPercentF) / (100 - $passingPercentF)) * 25, 2);
        }

        if ($passingPercentF <= 0) {
            return (float) $zeroEquivalent;
        }

        return round($zeroEquivalent + ($rawPercent / $passingPercentF) * (75 - $zeroEquivalent), 2);
    }

    public function attendanceEquivalent(?string $code, ?GradingComponent $component = null): ?float
    {
        $defaults = ['P' => 100.0, 'L' => 90.0, 'E' => 85.0, 'A' => 65.0];

        if (! isset($defaults[$code ?? ''])) {
            return null;
        }

        if ($component === null) {
            return $defaults[$code];
        }

        $custom = match ($code) {
            'P' => $component->attendance_present,
            'L' => $component->attendance_late,
            'E' => $component->attendance_excused,
            'A' => $component->attendance_absent,
            default => null,
        };

        return $custom !== null ? (float) $custom : $defaults[$code];
    }

    public function componentAverage(GradingComponent $component, Enrollment $enrollment): ?float
    {
        $items = $component->items;
        if ($items->isEmpty()) {
            return null;
        }

        $scores = [];
        foreach ($items as $item) {
            $grade = $item->grades->firstWhere('enrollment_id', $enrollment->id);

            if ($component->type === 'attendance') {
                $score = $this->attendanceEquivalent($grade?->attendance_code, $component);
            } elseif (in_array($component->type, ['quiz', 'exam'], true)) {
                $score = $grade?->raw_score === null
                    ? null
                    : $this->transmute(
                        (float) $grade->raw_score,
                        (int) $item->max_score,
                        (int) ($item->passing_percent ?? 60),
                        (int) ($item->zero_equivalent ?? 60),
                    );
            } else {
                $score = $grade?->raw_score === null ? null : round((float) $grade->raw_score, 2);
            }

            if ($score !== null) {
                $scores[] = $score;
            }
        }

        if (empty($scores)) {
            return null;
        }

        return round(array_sum($scores) / count($scores), 2);
    }

    public function periodGrade(ClassRecord $classRecord, string $period, Enrollment $enrollment): array
    {
        $components = $classRecord->gradingComponents
            ->where('period', $period)
            ->where('enabled', true);

        if ($components->isEmpty()) {
            return ['grade' => null, 'status' => 'inc'];
        }

        $totalWeight = $components->sum('weight_percent');
        $weightedSum = 0.0;
        $anyGraded = false;

        foreach ($components as $component) {
            $avg = $this->componentAverage($component, $enrollment);

            if ($component->type === 'exam' && $avg === null) {
                return ['grade' => null, 'status' => 'inc'];
            }

            if ($avg !== null) {
                $anyGraded = true;
            }

            $weightedSum += ($avg ?? 0) * ($component->weight_percent / max($totalWeight, 1));
        }

        if (! $anyGraded) {
            return ['grade' => null, 'status' => 'inc'];
        }

        return ['grade' => round($weightedSum, 2), 'status' => 'ok'];
    }

    public function partialPeriodGrade(ClassRecord $classRecord, string $period, Enrollment $enrollment): ?float
    {
        $components = $classRecord->gradingComponents
            ->where('period', $period)
            ->where('enabled', true);

        if ($components->isEmpty()) {
            return null;
        }

        $totalWeight = $components->sum('weight_percent');
        $weightedSum = 0.0;
        $anyGraded = false;

        foreach ($components as $component) {
            $avg = $this->componentAverage($component, $enrollment);

            if ($avg === null) {
                continue;
            }

            $anyGraded = true;
            $weightedSum += $avg * ($component->weight_percent / max($totalWeight, 1));
        }

        return $anyGraded ? round($weightedSum, 2) : null;
    }

    public function overallGrade(array $prelim, array $midterm, array $finals): array
    {
        $terms = [
            'prelim' => $prelim['grade'],
            'midterm' => $midterm['grade'],
            'finals' => $finals['grade'],
        ];

        if ($prelim['status'] === 'inc' || $midterm['status'] === 'inc' || $finals['status'] === 'inc') {
            return ['overall' => null, 'status' => 'inc', 'terms' => $terms];
        }

        $overall = round(($prelim['grade'] + $midterm['grade'] + $finals['grade']) / 3, 2);

        return ['overall' => $overall, 'status' => 'ok', 'terms' => $terms];
    }

    public function remarks(array $overall): string
    {
        if ($overall['status'] === 'inc') {
            return 'INCOMPLETE';
        }

        $passing = Setting::current()->passing_grade;

        return $overall['overall'] >= $passing ? 'PASSED' : 'FAILED';
    }
}