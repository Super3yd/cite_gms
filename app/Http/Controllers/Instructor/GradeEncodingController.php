<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\ClassRecord;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Models\GradingComponent;
use App\Models\Setting;
use App\Services\GradeComputationService;
use App\Services\TermEditGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class GradeEncodingController extends Controller
{
    public function __construct(
        private GradeComputationService $grades,
        private TermEditGuard $termGuard,
    ) {}

    private const PERIODS = ['prelim', 'midterm', 'finals'];

    private const DEFAULT_WEIGHTS = [
        'quiz' => 0,
        'attendance' => 0,
        'class_participation' => 0,
        'graded_recitation' => 0,
        'assignment' => 0,
        'activity' => 0,
        'project' => 0,
        'exam' => 0,
    ];

    private const DISPLAY_ORDER = [
        'quiz',
        'attendance',
        'class_participation',
        'graded_recitation',
        'assignment',
        'activity',
        'project',
        'exam',
    ];

    private const ATTENDANCE_CODES = ['P', 'L', 'E', 'A'];

    private const TRANSMUTED_TYPES = ['quiz', 'exam'];

    private function ensureDefaultComponents(ClassRecord $classRecord, string $period): void
    {
        app(GradingComponentController::class)->ensureComponentsSeeded($classRecord, $period);
    }

    private function sortComponents(Collection $components): Collection
    {
        return $components
            ->sortBy(function ($c) {
                $pos = array_search($c->type, self::DISPLAY_ORDER, true);

                return $pos === false ? PHP_INT_MAX : $pos;
            })
            ->values();
    }

    private function sortedEnrollments(ClassRecord $classRecord): Collection
    {
        return $classRecord->enrollments
            ->sortBy(fn ($e) => $e->student->full_name, SORT_NATURAL | SORT_FLAG_CASE)
            ->values();
    }

    private function authorizeOwner(Request $request, ClassRecord $classRecord): void
    {
        abort_unless($classRecord->instructor_id === $request->user()->id, 403);
    }

    public function index(Request $request)
    {
        $viewingTerm = AcademicTerm::viewing();

        $classes = ClassRecord::where('instructor_id', $request->user()->id)
            ->where('academic_term_id', $viewingTerm?->id ?? 0)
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

        return Inertia::render('Instructor/grade-encoding/index', [
            'classes' => $classes,
            'selectedTermId' => $viewingTerm?->id,
        ]);
    }

    public function show(Request $request, ClassRecord $classRecord, string $period)
    {
        $this->authorizeOwner($request, $classRecord);
        abort_unless(in_array($period, [...self::PERIODS, 'overall'], true), 404);

        if ($period !== 'overall') {
            $this->ensureDefaultComponents($classRecord, $period);
        }

        $classRecord->load(['subject', 'program', 'enrollments.student', 'gradingComponents.items.grades']);

        $allComponents = $period !== 'overall'
            ? $this->sortComponents($classRecord->gradingComponents->where('period', $period))
            : collect();
        $enabledComponents = $allComponents->where('enabled', true)->values();

        $activeTypes = $enabledComponents->pluck('type')->values()->toArray();

        $componentConfig = $allComponents->map(fn ($c) => [
            'type' => $c->type,
            'weight' => (float) $c->weight_percent,
            'enabled' => (bool) $c->enabled,
            'hasItems' => $c->items->isNotEmpty(),
        ])->values()->toArray();

        $students = $this->sortedEnrollments($classRecord)
            ->map(function ($enrollment) use ($classRecord, $period, $enabledComponents) {
                $prelim = $this->grades->periodGrade($classRecord, 'prelim', $enrollment);
                $midterm = $this->grades->periodGrade($classRecord, 'midterm', $enrollment);
                $finals = $this->grades->periodGrade($classRecord, 'finals', $enrollment);
                $overall = $this->grades->overallGrade($prelim, $midterm, $finals);

                $breakdown = [$period => []];
                if ($period !== 'overall') {
                    foreach ($enabledComponents as $component) {
                        $breakdown[$period][$component->type] = $this->grades->componentAverage($component, $enrollment);
                    }
                }

                return [
                    'enrollmentId' => $enrollment->id,
                    'studentNumber' => $enrollment->student->student_number,
                    'fullName' => $enrollment->student->full_name,
                    'isDropped' => $enrollment->dropped_at !== null,
                    'prelim' => $prelim,
                    'midterm' => $midterm,
                    'finals' => $finals,
                    'overall' => $overall,
                    'remarks' => $enrollment->dropped_at !== null ? 'DROPPED' : $this->grades->remarks($overall),
                    'breakdown' => $breakdown,
                ];
            })->values();

        $gradeSummary = [
            'periods' => self::PERIODS,
            'periodComponents' => [$period => $activeTypes],
            'periodWeights' => [$period => $enabledComponents->pluck('weight_percent', 'type')->map(fn ($w) => (float) $w)->toArray()],
            'periodComponentConfig' => [$period => $componentConfig],
            'passingGrade' => (float) Setting::current()->passing_grade,
            'students' => $students,
        ];

        return Inertia::render('Instructor/Classes/Grades', [
            'classRecord' => $this->classRecordMini($classRecord),
            'period' => $period,
            'gradeSummary' => $gradeSummary,
            'termIsActive' => $this->termGuard->termIsActive($classRecord),
            'inheritedFrom' => $period !== 'overall'
                ? app(GradingComponentController::class)->inheritedFromName($classRecord, $period)
                : null,
        ]);
    }

    public function settings(Request $request, ClassRecord $classRecord, string $period)
    {
        $this->authorizeOwner($request, $classRecord);
        abort_unless(in_array($period, self::PERIODS, true), 404);

        $classRecord->load(['subject']);

        $this->ensureDefaultComponents($classRecord, $period);

        $components = $this->sortComponents(
            $classRecord->gradingComponents()
                ->with('items')
                ->where('period', $period)
                ->get()
        )->map(fn ($c) => [
            'id' => $c->id,
            'type' => $c->type,
            'weightPercent' => (float) $c->weight_percent,
            'enabled' => (bool) $c->enabled,
            'items' => $c->items->map(fn ($item) => [
                'id' => $item->id,
                'name' => $item->name,
                'maxScore' => $item->max_score,
                'passingPercent' => $item->passing_percent,
                'zeroEquivalent' => $item->zero_equivalent,
            ])->values(),
        ])->values();

        return Inertia::render('Instructor/Classes/GradingSettings', [
            'classRecord' => [
                'id' => $classRecord->id,
                'subject' => $classRecord->subject->title,
            ],
            'period' => $period,
            'components' => $components,
            'inheritedFrom' => app(GradingComponentController::class)->inheritedFromName($classRecord, $period),
        ]);
    }

    public function encode(Request $request, ClassRecord $classRecord, string $period, string $type)
    {
        $this->authorizeOwner($request, $classRecord);
        abort_unless(in_array($period, self::PERIODS, true), 404);
        abort_unless(array_key_exists($type, self::DEFAULT_WEIGHTS), 404);

        $this->ensureDefaultComponents($classRecord, $period);

        $classRecord->load(['subject', 'enrollments.student']);

        $termIsActive = $this->termGuard->termIsActive($classRecord);
        $editableIds = $this->termGuard->editableEnrollmentIds($classRecord);

        $component = GradingComponent::with('items')
            ->where('class_record_id', $classRecord->id)
            ->where('period', $period)
            ->where('type', $type)
            ->firstOrFail();

        $items = $component->items->map(fn ($item) => [
            'id' => $item->id,
            'name' => $item->name,
            'maxScore' => $item->max_score,
            'passingPercent' => $item->passing_percent,
            'zeroEquivalent' => $item->zero_equivalent,
        ])->values();

        $gradesByEnrollment = Grade::whereIn('grade_item_id', $items->pluck('id'))->get()->groupBy('enrollment_id');

        $rows = $this->sortedEnrollments($classRecord)
            ->map(function ($enrollment) use ($gradesByEnrollment, $type, $editableIds) {
                $scores = [];
                foreach ($gradesByEnrollment->get($enrollment->id, collect()) as $grade) {
                    $scores[(string) $grade->grade_item_id] = $type === 'attendance'
                        ? $grade->attendance_code
                        : $grade->raw_score;
                }

                return [
                    'enrollmentId' => $enrollment->id,
                    'studentNumber' => $enrollment->student->student_number,
                    'fullName' => $enrollment->student->full_name,
                    'isDropped' => $enrollment->dropped_at !== null,
                    'locked' => ! $editableIds->contains($enrollment->id),
                    'scores' => $scores,
                ];
            })->values();

        return Inertia::render('Instructor/Classes/GradeEncoding', [
            'classRecord' => [
                'id' => $classRecord->id,
                'subject' => $classRecord->subject->title,
            ],
            'period' => $period,
            'type' => $type,
            'isAttendance' => $type === 'attendance',
            'weightPercent' => (float) $component->weight_percent,
            'componentId' => $component->id,
            'termIsActive' => $termIsActive,
            'items' => $items,
            'rows' => $rows,
            'attendanceScale' => $type === 'attendance' ? [
                'present' => $component->attendance_present !== null ? (float) $component->attendance_present : null,
                'late' => $component->attendance_late !== null ? (float) $component->attendance_late : null,
                'excused' => $component->attendance_excused !== null ? (float) $component->attendance_excused : null,
                'absent' => $component->attendance_absent !== null ? (float) $component->attendance_absent : null,
            ] : null,
        ]);
    }

    public function save(Request $request)
    {
        $data = $request->validate([
            'is_attendance' => 'required|boolean',
            'scores' => 'required|array|min:1',
            'scores.*.enrollment_id' => 'required|integer|exists:enrollments,id',
            'scores.*.grade_item_id' => 'required|integer|exists:grade_items,id',
            'scores.*.value' => 'nullable',
        ]);

        $isAttendance = (bool) $data['is_attendance'];
        $scores = collect($data['scores']);

        $enrollmentIds = $scores->pluck('enrollment_id')->unique()->values();
        $enrollments = Enrollment::whereIn('id', $enrollmentIds)
            ->get(['id', 'class_record_id', 'dropped_at'])
            ->keyBy('id');
        $classIds = $enrollments->pluck('class_record_id')->unique()->values();

        $classRecords = ClassRecord::with('academicTerm')
            ->whereIn('id', $classIds)
            ->where('instructor_id', $request->user()->id)
            ->get();

        abort_unless($classRecords->count() === $classIds->count(), 403);

        $editable = array_flip(
            $classRecords
                ->flatMap(fn (ClassRecord $cr) => $this->termGuard->editableEnrollmentIds($cr))
                ->map(fn ($id) => (int) $id)
                ->all()
        );

        $droppedIds = $enrollments->whereNotNull('dropped_at')->keys()->all();
        $lockedAttempt = false;

        $data['scores'] = array_filter(
            $data['scores'],
            function ($row) use ($droppedIds, $editable, &$lockedAttempt) {
                $id = (int) $row['enrollment_id'];

                if (in_array($id, $droppedIds, true)) {
                    return false;
                }

                if (! isset($editable[$id])) {
                    $lockedAttempt = true;

                    return false;
                }

                return true;
            }
        );

        if (empty($data['scores'])) {
            return $lockedAttempt
                ? back()->withErrors([
                    'scores' => 'This class is from a past term. Only students who failed or have an INC can be edited.',
                ])
                : back();
        }

        $itemMap = [];
        GradingComponent::with('items')
            ->whereIn('class_record_id', $classIds)
            ->get()
            ->each(function ($component) use (&$itemMap) {
                foreach ($component->items as $item) {
                    $itemMap[$item->id] = ['component' => $component, 'item' => $item];
                }
            });

        $clean = [];

        foreach ($data['scores'] as $i => $row) {
            $entry = $itemMap[$row['grade_item_id']] ?? null;
            $enrollment = $enrollments[$row['enrollment_id']];

            if (! $entry || $entry['component']->class_record_id !== $enrollment->class_record_id) {
                throw ValidationException::withMessages([
                    "scores.$i.grade_item_id" => 'This item does not belong to the student\'s class.',
                ]);
            }

            $component = $entry['component'];
            $item = $entry['item'];

            if (($component->type === 'attendance') !== $isAttendance) {
                throw ValidationException::withMessages([
                    "scores.$i.grade_item_id" => 'Score type does not match this component.',
                ]);
            }

            $value = $row['value'] ?? null;
            if ($value === '' || $value === null) {
                $value = null;
            } elseif ($isAttendance) {
                $value = strtoupper((string) $value);
                if (! in_array($value, self::ATTENDANCE_CODES, true)) {
                    throw ValidationException::withMessages([
                        "scores.$i.value" => 'Attendance must be P, L, E, or A.',
                    ]);
                }
            } else {
                if (! is_numeric($value) || (float) $value < 0) {
                    throw ValidationException::withMessages([
                        "scores.$i.value" => 'Score must be a number, 0 or higher.',
                    ]);
                }

                $max = in_array($component->type, self::TRANSMUTED_TYPES, true) ? (float) $item->max_score : 100.0;

                if ((float) $value > $max) {
                    throw ValidationException::withMessages([
                        "scores.$i.value" => "Score cannot exceed {$max}.",
                    ]);
                }

                $value = (float) $value;
            }

            $clean[] = [
                'enrollment_id' => $row['enrollment_id'],
                'grade_item_id' => $row['grade_item_id'],
                'value' => $value,
            ];
        }

        DB::transaction(function () use ($clean, $isAttendance) {
            foreach ($clean as $row) {
                Grade::updateOrCreate(
                    ['enrollment_id' => $row['enrollment_id'], 'grade_item_id' => $row['grade_item_id']],
                    $isAttendance
                        ? ['attendance_code' => $row['value'], 'raw_score' => null]
                        : ['raw_score' => $row['value'], 'attendance_code' => null]
                );
            }
        });

        return back();
    }

    public function saveWeights(Request $request, ClassRecord $classRecord, string $period)
    {
        $this->authorizeOwner($request, $classRecord);
        abort_unless(in_array($period, self::PERIODS, true), 404);

        return app(GradingComponentController::class)->updateWeights($request, $classRecord, $period);
    }

    public function updateAttendanceScale(Request $request, ClassRecord $classRecord, GradingComponent $component)
    {
        $this->authorizeOwner($request, $classRecord);
        abort_unless($component->class_record_id === $classRecord->id, 404);
        abort_unless($component->type === 'attendance', 422);

        if (! $this->termGuard->termIsActive($classRecord)) {
            return back()->withErrors(['term' => 'This term is not active. Grades are view only.']);
        }

        $data = $request->validate([
            'attendance_present' => 'nullable|numeric|min:0|max:100',
            'attendance_late' => 'nullable|numeric|min:0|max:100',
            'attendance_excused' => 'nullable|numeric|min:0|max:100',
            'attendance_absent' => 'nullable|numeric|min:0|max:100',
        ]);

        $component->update($data);

        return back();
    }

    private function classRecordMini(ClassRecord $cr): array
    {
        return [
            'id' => $cr->id,
            'courseDescription' => $cr->subject->title,
            'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
            'section' => trim("{$cr->program?->code} {$cr->year}-{$cr->block}"),
            'studentCount' => $cr->enrollments->count(),
        ];
    }
}