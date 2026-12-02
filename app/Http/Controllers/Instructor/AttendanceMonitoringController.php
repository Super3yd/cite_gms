<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\ClassRecord;
use App\Models\Grade;
use App\Models\GradingComponent;
use Illuminate\Http\Request;
use Inertia\Inertia;

class AttendanceMonitoringController extends Controller
{
    private function termsProp(): array
    {
        $terms = AcademicTerm::with('academicYear')->orderByDesc('id')->get()->map(fn ($t) => [
            'id' => $t->id,
            'semester' => $t->semester,
            'school_year' => "{$t->academicYear->year_start}-{$t->academicYear->year_end}",
            'is_active' => $t->is_active,
        ]);
        $selectedTermId = $terms->firstWhere('is_active', true)['id'] ?? $terms->first()['id'] ?? null;

        return [$terms, $selectedTermId];
    }

    private function semesterLabel(string $semester): string
    {
        return match ($semester) {
            '1st' => '1ST SEMESTER',
            '2nd' => '2ND SEMESTER',
            'mid_year' => 'MID-YEAR',
            default => strtoupper($semester),
        };
    }

    public function index(Request $request)
    {
        [$terms, $selectedTermId] = $this->termsProp();

        $classes = ClassRecord::where('instructor_id', $request->user()->id)
            ->where('academic_term_id', $selectedTermId)
            ->with(['subject', 'program', 'enrollments'])
            ->get()
            ->map(fn (ClassRecord $cr) => [
                'id' => $cr->id,
                'subjectCode' => $cr->subject->code,
                'subjectTitle' => $cr->subject->title,
                'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
                'section' => trim("{$cr->program?->code} {$cr->year}-{$cr->block}"),
                'studentCount' => $cr->enrollments->count(),
                'color' => $cr->color,
            ]);

        return Inertia::render('Instructor/AttendanceMonitoring/Index', [
            'classes' => $classes,
            'terms' => $terms,
            'selectedTermId' => $selectedTermId,
        ]);
    }

    public function show(Request $request, ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === $request->user()->id, 403);

        $classRecord->load(['subject', 'program', 'enrollments.student', 'instructor', 'academicTerm.academicYear']);

        $courseCode = collect([$classRecord->lecture_code, $classRecord->lab_code])->filter()->implode('-') ?: null;

        $term = $classRecord->academicTerm;
        $academicYear = $term
            ? "{$this->semesterLabel($term->semester)}, {$term->academicYear->year_start}-{$term->academicYear->year_end}"
            : null;

        $scheduleParts = [];
        if ($classRecord->lecture_days && $classRecord->lecture_time) {
            $scheduleParts[] = "{$classRecord->lecture_days}({$classRecord->lecture_time})";
        }
        if ($classRecord->lab_days && $classRecord->lab_time) {
            $scheduleParts[] = "{$classRecord->lab_days}({$classRecord->lab_time})";
        }
        $schedule = $scheduleParts ? implode(', ', $scheduleParts) : null;

        $periods = ['prelim', 'midterm', 'finals'];

        $periodData = collect($periods)->mapWithKeys(function (string $period) use ($classRecord) {
            $component = GradingComponent::with(['items' => fn ($q) => $q->orderBy('created_at')])
                ->where('class_record_id', $classRecord->id)
                ->where('period', $period)
                ->where('type', 'attendance')
                ->first();

            $items = $component?->items ?? collect();
            $itemIds = $items->pluck('id');

            $gradesByEnrollment = Grade::whereIn('grade_item_id', $itemIds)->get()->groupBy('enrollment_id');

            $itemIdsWithGrades = Grade::whereIn('grade_item_id', $itemIds)
                ->whereNotNull('attendance_code')
                ->distinct()
                ->pluck('grade_item_id');

            $items = $items->whereIn('id', $itemIdsWithGrades)->values();

            return [$period => [
                'items' => $items->map(fn ($item) => [
                    'id' => $item->id,
                    'name' => $item->name,
                ])->values(),
                'gradesByEnrollment' => $gradesByEnrollment,
            ]];
        });

        $students = $classRecord->enrollments
            ->sortBy(fn ($e) => $e->student->full_name, SORT_NATURAL | SORT_FLAG_CASE)
            ->map(function ($enrollment) use ($periodData, $periods) {
                $attendance = [];
                foreach ($periods as $period) {
                    $grades = $periodData[$period]['gradesByEnrollment']->get($enrollment->id, collect());
                    $codes = [];
                    foreach ($grades as $grade) {
                        $codes[(string) $grade->grade_item_id] = $grade->attendance_code;
                    }
                    $attendance[$period] = $codes;
                }

                return [
                    'enrollmentId' => $enrollment->id,
                    'studentNumber' => $enrollment->student->student_number,
                    'fullName' => $enrollment->student->full_name,
                    'attendance' => $attendance,
                ];
            })->values();

        return Inertia::render('Instructor/AttendanceMonitoring/Show', [
            'classRecord' => [
                'id' => $classRecord->id,
                'courseCode' => $courseCode,
                'subject' => $classRecord->subject->title,
                'section' => trim("{$classRecord->program?->code} {$classRecord->year}-{$classRecord->block}"),
                'academicYear' => $academicYear,
                'schedule' => $schedule,
                'instructor' => $classRecord->instructor->name,
            ],
            'periods' => $periods,
            'periodItems' => $periodData->map(fn ($d) => $d['items']),
            'students' => $students,
        ]);
    }
}