<?php

namespace App\Http\Controllers;

use App\Models\AcademicTerm;
use App\Models\ClassRecord;
use App\Models\Setting;
use App\Services\GradeComputationService;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Inertia\Inertia;

class DashboardController extends Controller
{
      private const ABSENT_RATE_LIMIT = 0.20;   // flag at 20% of recorded sessions or more
    private const ABSENT_RATE_SEVERE = 0.30;  // 30% or more is marked as urgent
    private const ABSENT_MIN_SESSIONS = 3;    // do not judge on fewer recorded sessions
    private const ITEM_MIN_SCORED = 1;        // an item counts as graded once this many students have a score
    private const MISSING_NAMES_SHOWN = 4;    // item names listed before "+N more"

    private const PERIOD_ORDER = ['prelim' => 0, 'midterm' => 1, 'finals' => 2];

    private const TYPE_LABELS = [
        'quiz' => 'Quiz',
        'assignment' => 'Assignment',
        'class_participation' => 'Class participation',
        'graded_recitation' => 'Graded recitation',
        'activity' => 'Activity',
        'project' => 'Project',
        'exam' => 'Exam',
        'attendance' => 'Attendance',
    ];

    private function todayDayCode(): string
    {
        $map = [0 => 'SU', 1 => 'M', 2 => 'T', 3 => 'W', 4 => 'TH', 5 => 'F', 6 => 'S'];

        return $map[now()->dayOfWeek];
    }

    private function dayTokens(?string $value): array
    {
        if (! $value) {
            return [];
        }

        preg_match_all('/su|th|m|t|w|f|s/i', $value, $matches);

        return array_map('strtoupper', $matches[0]);
    }

   
    private function weightsFor(ClassRecord $cr): array
    {
        return collect(['prelim', 'midterm', 'finals'])
            ->map(function (string $period) use ($cr) {
                $components = $cr->gradingComponents
                    ->where('period', $period)
                    ->where('enabled', true);

                return [
                    'period' => $period,
                    'total' => round((float) $components->sum('weight_percent'), 2),
                    'components' => $components
                        ->map(fn ($c) => [
                            'type' => $c->type,
                            'label' => $this->typeLabel($c->type),
                            'weight' => round((float) $c->weight_percent, 2),
                        ])
                        ->values()
                        ->all(),
                ];
            })
            ->values()
            ->all();
    }

    public function index(Request $request)
    {
        $viewingTerm = AcademicTerm::viewing();

        $classRecordModels = ClassRecord::where('instructor_id', $request->user()->id)
            ->where('academic_term_id', $viewingTerm?->id ?? 0)
            ->with([
                'subject',
                'program',
                'enrollments.student',
                'gradingComponents.items.grades',
            ])
            ->get();

        $classRecords = $classRecordModels->map(function (ClassRecord $cr) {
            $studentCount = $cr->enrollments->count();

            $totalCells = 0;
            $filledCells = 0;
            foreach ($cr->gradingComponents as $component) {
                foreach ($component->items as $item) {
                    $totalCells += $studentCount;
                    $filledCells += $item->grades
                        ->filter(fn ($g) => $g->raw_score !== null || $g->attendance_code !== null)
                        ->count();
                }
            }
            $completion = $totalCells > 0 ? (int) round(($filledCells / $totalCells) * 100) : 0;

            return [
                'id' => $cr->id,
                'subject' => $cr->subject->title,
                'subjectCode' => $cr->subject->code,
                'subjectUnits' => $cr->subject->units,
                'section' => trim("{$cr->program?->code} {$cr->year}-{$cr->block}"),
                'studentCount' => $studentCount,
                'completion' => $completion,
                'status' => $completion === 0 ? 'draft' : ($completion === 100 ? 'complete' : 'in_progress'),
                'color' => $cr->color,
                'lectureCode' => $cr->lecture_code,
                'lectureDays' => $cr->lecture_days,
                'lectureTime' => $cr->lecture_time,
                'lectureRoom' => $cr->lecture_room,
                'labCode' => $cr->lab_code,
                'labDays' => $cr->lab_days,
                'labTime' => $cr->lab_time,
                'labRoom' => $cr->lab_room,
                'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
            ];
        });

        $todayCode = $this->todayDayCode();

        $classesToday = $classRecordModels
            ->filter(fn (ClassRecord $cr) => in_array($todayCode, $this->dayTokens($cr->lecture_days), true)
                || in_array($todayCode, $this->dayTokens($cr->lab_days), true))
            ->count();

        $programsTaught = $classRecordModels
            ->map(fn (ClassRecord $cr) => $cr->program?->code)
            ->filter()
            ->unique()
            ->count();

        $distinctStudents = $classRecordModels
            ->flatMap(fn (ClassRecord $cr) => $cr->enrollments->pluck('student_id'))
            ->unique()
            ->count();

        $stats = [
            'totalClasses' => $classRecords->count(),
            'totalCourses' => $classRecords->pluck('subjectCode')->unique()->count(),
            'totalStudents' => $distinctStudents,
            'totalSubjects' => $classRecords->pluck('subjectCode')->unique()->count(),
            'totalUnits' => $classRecords->unique('subjectCode')->sum('subjectUnits'),
            'pendingCount' => $classRecords->where('completion', '<', 100)->count(),
            'classesToday' => $classesToday,
            'programsTaught' => $programsTaught,
        ];

        $gradeService = app(GradeComputationService::class);
        $periods = ['prelim', 'midterm', 'finals'];

        
        $termRows = $classRecordModels->mapWithKeys(function (ClassRecord $cr) use ($gradeService) {
            return [
                $cr->id => $cr->enrollments->mapWithKeys(function ($enrollment) use ($cr, $gradeService) {
                    $prelimFull = $gradeService->periodGrade($cr, 'prelim', $enrollment);
                    $midtermFull = $gradeService->periodGrade($cr, 'midterm', $enrollment);
                    $finalsFull = $gradeService->periodGrade($cr, 'finals', $enrollment);
                    $overall = $gradeService->overallGrade($prelimFull, $midtermFull, $finalsFull);

                    return [
                        $enrollment->id => [
                            'name' => $enrollment->student->full_name,
                            'studentNumber' => $enrollment->student->student_number,
                            'prelim' => $gradeService->partialPeriodGrade($cr, 'prelim', $enrollment),
                            'midterm' => $gradeService->partialPeriodGrade($cr, 'midterm', $enrollment),
                            'finals' => $gradeService->partialPeriodGrade($cr, 'finals', $enrollment),
                            'final' => $overall['overall'],
                        ],
                    ];
                }),
            ];
        });

        $topPerformers = $classRecordModels->map(function (ClassRecord $cr) use ($periods, $termRows) {
            $currentTerm = collect($periods)->reverse()->first(
                fn ($p) => $cr->gradingComponents
                    ->where('period', $p)
                    ->where('enabled', true)
                    ->contains(fn ($c) => $c->items->contains(
                        fn ($i) => $i->grades->contains(
                            fn ($g) => $g->raw_score !== null || $g->attendance_code !== null
                        )
                    ))
            ) ?? 'prelim';

            $rows = $termRows->get($cr->id)->values();

            $ranked = fn (string $key) => $rows
                ->filter(fn ($r) => $r[$key] !== null)
                ->sortByDesc($key)
                ->values()
                ->take(100)
                ->map(fn ($r) => [
                    'name' => $r['name'],
                    'studentNumber' => $r['studentNumber'],
                    'grade' => $r[$key],
                ])
                ->values();

            return [
                'classId' => $cr->id,
                'subjectCode' => $cr->subject->code,
                'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
                'subject' => $cr->subject->title,
                'section' => trim("{$cr->program?->code} {$cr->year}-{$cr->block}"),
                'currentTerm' => $currentTerm,
                'weights' => $this->weightsFor($cr),
                'grades' => [
                    'prelim' => $ranked('prelim'),
                    'midterm' => $ranked('midterm'),
                    'finals' => $ranked('finals'),
                    'final' => $ranked('final'),
                ],
            ];
        })->values();

        $attention = $this->attentionStudents($classRecordModels);

        return Inertia::render('dashboard', [
            'classRecords' => $classRecords->values(),
            'stats' => $stats,
            'selectedTermId' => $viewingTerm?->id,
            'topPerformers' => $topPerformers,
            'passingGrade' => (float) Setting::current()->passing_grade,
            'attention' => [
                'total' => $attention->count(),
                'students' => $attention->values(),
                'rules' => [
                    'absentPercent' => (int) round(self::ABSENT_RATE_LIMIT * 100),
                ],
            ],
        ]);
    }

    
    private function attentionStudents(Collection $classRecords): Collection
    {
        $flagged = collect();

        foreach ($classRecords as $cr) {
            // Dropped students are already handled, so they are not flagged.
            $active = $cr->enrollments->filter(fn ($e) => $e->dropped_at === null)->values();

            if ($active->isEmpty()) {
                continue;
            }

            $scored = $this->scoredItems($cr);
            $attendance = $this->attendanceCounts($cr);

            foreach ($active as $enrollment) {
                $reasons = array_merge(
                    $this->attendanceReasons($attendance[$enrollment->id] ?? null),
                    $this->missingReasons($scored, $enrollment->id),
                );

                if ($reasons === []) {
                    continue;
                }

               
                usort($reasons, fn ($a, $b) => (self::PERIOD_ORDER[$a['period'] ?? ''] ?? 99) <=> (self::PERIOD_ORDER[$b['period'] ?? ''] ?? 99));

                $flagged->push([
                    'key' => "{$cr->id}-{$enrollment->id}",
                    'enrollmentId' => $enrollment->id,
                    'classId' => $cr->id,
                    'name' => $enrollment->student->full_name,
                    'studentNumber' => $enrollment->student->student_number,
                    'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
                    'subjectCode' => $cr->subject->code,
                    'section' => trim("{$cr->program?->code} {$cr->year}-{$cr->block}"),
                    'severity' => array_sum(array_column($reasons, 'severity')),
                    'reasons' => $reasons,
                ]);
            }
        }

        return $flagged
            ->sortBy(fn ($s) => mb_strtolower($s['name']), SORT_NATURAL)
            ->values();
    }

   
    private function scoredItems(ClassRecord $cr): Collection
    {
        $items = collect();

        foreach ($cr->gradingComponents as $component) {
            if (! $component->enabled || $component->type === 'attendance') {
                continue;
            }

            foreach ($component->items->values() as $index => $item) {
                $scores = $item->grades
                    ->filter(fn ($g) => $g->raw_score !== null)
                    ->pluck('raw_score', 'enrollment_id');

                if ($scores->count() < self::ITEM_MIN_SCORED) {
                    continue;
                }

                $items->push([
                    'type' => $component->type,
                    'period' => $component->period,
                    'name' => trim((string) $item->name) !== '' ? trim($item->name) : 'Item '.($index + 1),
                    'scores' => $scores,
                ]);
            }
        }

        return $items;
    }

    
    private function attendanceCounts(ClassRecord $cr): array
    {
        $counts = [];

        foreach ($cr->gradingComponents as $component) {
            if ($component->type !== 'attendance') {
                continue;
            }

            foreach ($component->items as $item) {
                foreach ($item->grades as $grade) {
                    if (! filled($grade->attendance_code)) {
                        continue;
                    }

                    $counts[$grade->enrollment_id] ??= ['recorded' => 0, 'absent' => 0, 'periods' => []];
                    $counts[$grade->enrollment_id]['recorded']++;

                    if ($grade->attendance_code === 'A') {
                        $counts[$grade->enrollment_id]['absent']++;
                        $counts[$grade->enrollment_id]['periods'][$component->period] =
                            ($counts[$grade->enrollment_id]['periods'][$component->period] ?? 0) + 1;
                    }
                }
            }
        }

        return $counts;
    }

    private function attendanceReasons(?array $counts): array
    {
        if (! $counts || $counts['recorded'] < self::ABSENT_MIN_SESSIONS || $counts['absent'] === 0) {
            return [];
        }

        $rate = $counts['absent'] / $counts['recorded'];

        if ($rate < self::ABSENT_RATE_LIMIT) {
            return [];
        }

        // The term with the most absences is the one worth opening.
        $periods = $counts['periods'];
        arsort($periods);

        return [[
            'group' => 'attendance',
            'label' => 'Absent '.(int) round($rate * 100).'% of sessions',
            'detail' => "{$counts['absent']} of {$counts['recorded']} recorded sessions",
            'severity' => $rate >= self::ABSENT_RATE_SEVERE ? 3 : 2,
            'period' => array_key_first($periods),
            'type' => 'attendance',
        ]];
    }

    private function typeLabel(string $type): string
    {
        return self::TYPE_LABELS[$type] ?? Str::headline($type);
    }

    /** "Quiz 1, Quiz 2, Quiz 3, Quiz 4 +2 more" */
    private function nameList(Collection $names): string
    {
        $shown = $names->take(self::MISSING_NAMES_SHOWN)->implode(', ');
        $extra = $names->count() - self::MISSING_NAMES_SHOWN;

        return $extra > 0 ? "{$shown} +{$extra} more" : $shown;
    }

    private function periodLabel(?string $period): string
    {
        return match ($period) {
            'prelim' => 'Prelim',
            'midterm' => 'Midterm',
            'finals' => 'Finals',
            default => '',
        };
    }

    
    private function missingReasons(Collection $scored, int $enrollmentId): array
    {
        if ($scored->isEmpty()) {
            return [];
        }

        $missing = $scored->filter(fn ($s) => ! $s['scores']->has($enrollmentId));

        if ($missing->isEmpty()) {
            return [];
        }

        $reasons = [];

        foreach ($missing->groupBy(fn ($i) => $i['period'].'|'.$i['type']) as $items) {
            $first = $items->first();
            $isExam = $first['type'] === 'exam';
            $period = $this->periodLabel($first['period']);

            $reasons[] = [
                'group' => 'scores',
                'label' => 'Not graded in '.trim($period.' '.$this->typeLabel($first['type'])),
                'detail' => $this->nameList($items->pluck('name')).($isExam ? ', counts as INC until entered' : ''),
                'severity' => $isExam ? 2 : 1,
                'period' => $first['period'],
                'type' => $first['type'],
            ];
        }

        return $reasons;
    }
}