<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Imports\StudentsImport;
use App\Models\AcademicTerm;
use App\Models\ClassRecord;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\Setting;
use App\Models\Student;
use App\Models\Subject;
use App\Services\GradeComputationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class ClassRecordController extends Controller
{
    public function __construct(private GradeComputationService $grades) {}

    private const DAYS = ['M', 'T', 'W', 'Th', 'F', 'S', 'Su'];

    private const TIME_RANGE_REGEX = '/^\d{1,2}:\d{2}\s*(AM|PM)\s*-\s*\d{1,2}:\d{2}\s*(AM|PM)$/i';

    private const COLOR_REGEX = '/^#[0-9A-Fa-f]{6}$/';

    public function index(Request $request)
    {
        $viewingTerm = AcademicTerm::viewing();

        $classRecords = ClassRecord::with(['subject', 'program', 'enrollments'])
            ->where('instructor_id', $request->user()->id)
            ->when($viewingTerm, fn ($q) => $q->where('academic_term_id', $viewingTerm->id))
            ->get();

        $classes = $classRecords->map(fn (ClassRecord $cr) => [
            'id' => $cr->id,
            'subjectCode' => $cr->subject->code,
            'subject' => $cr->subject->title,
            'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
            'section' => sprintf('%s %s - Block %s', $cr->program->code, $cr->year, $cr->block),
            'studentCount' => $cr->enrollments->count(),
            'color' => $cr->color,
        ])->values();

        return Inertia::render('Instructor/Classes/index', [
            'classes' => $classes,
            'stats' => [
                'totalClasses' => $classRecords->count(),
                'totalStudents' => $classRecords->sum(fn (ClassRecord $cr) => $cr->enrollments->count()),
            ],
            'selectedTermId' => $viewingTerm?->id,
        ]);
    }

    public function show(ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        $classRecord->load(['subject', 'program', 'academicTerm.academicYear', 'enrollments', 'instructor']);

        $lectureSchedule = $classRecord->lecture_days && $classRecord->lecture_time
            ? "{$classRecord->lecture_days}({$classRecord->lecture_time})"
            : null;
        $labSchedule = $classRecord->lab_days && $classRecord->lab_time
            ? "{$classRecord->lab_days}({$classRecord->lab_time})"
            : null;

        $courseCode = collect([$classRecord->lecture_code, $classRecord->lab_code])
            ->filter()
            ->implode('-');

        $term = $classRecord->academicTerm;
        $semesterLabel = $term
            ? sprintf(
                '%s SEMESTER, %d-%d',
                $term->semester === '1st' ? '1ST' : ($term->semester === '2nd' ? '2ND' : strtoupper($term->semester)),
                $term->academicYear->year_start,
                $term->academicYear->year_end
            )
            : null;

        return Inertia::render('Instructor/Classes/show', [
            'classRecord' => [
                'id' => $classRecord->id,
                'semesterAy' => $semesterLabel,
                'course' => $classRecord->program->code,
                'courseCode' => $courseCode ?: null,
                'courseDescription' => $classRecord->subject->title,
                'schedule' => collect([$lectureSchedule, $labSchedule])->filter()->implode(', ') ?: null,
                'instructor' => $classRecord->instructor->name ?? Auth::user()->name,
                ...$this->signatories($classRecord),
                'studentCount' => $classRecord->enrollments->count(),
                'maleCount' => $classRecord->enrollments->where('gender', 'male')->count(),
                'femaleCount' => $classRecord->enrollments->where('gender', 'female')->count(),
            ],
            'signatoryOptions' => $this->signatoryOptions($classRecord),
        ]);
    }

    public function classRecordsIndex(Request $request)
    {
        $viewingTerm = AcademicTerm::viewing();

        $classRecords = ClassRecord::with(['subject', 'program', 'enrollments'])
            ->where('instructor_id', $request->user()->id)
            ->when($viewingTerm, fn ($q) => $q->where('academic_term_id', $viewingTerm->id))
            ->get();

        $classes = $classRecords->map(function (ClassRecord $cr) {
            $courseCode = collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-');
            $total = $cr->enrollments->count();

            $gradedCount = 0;
            foreach ($cr->enrollments as $enrollment) {
                $prelim = $this->grades->periodGrade($cr, 'prelim', $enrollment);
                $midterm = $this->grades->periodGrade($cr, 'midterm', $enrollment);
                $finals = $this->grades->periodGrade($cr, 'finals', $enrollment);
                $overall = $this->grades->overallGrade($prelim, $midterm, $finals);

                if (($overall['status'] ?? null) !== 'inc') {
                    $gradedCount++;
                }
            }

            $completion = $total > 0 ? (int) round(($gradedCount / $total) * 100) : 0;

            return [
                'id' => $cr->id,
                'subjectCode' => $cr->subject->code,
                'subject' => $cr->subject->title,
                'courseCode' => $courseCode ?: null,
                'section' => sprintf('%s %s-%s', $cr->program->code, $cr->year, $cr->block),
                'studentCount' => $total,
                'completion' => $completion,
                'status' => $completion === 100 ? 'finalized' : 'draft',
                'color' => $cr->color,
            ];
        })->values();

        return Inertia::render('Instructor/ClassRecords/index', [
            'classes' => $classes,
            'selectedTermId' => $viewingTerm?->id,
        ]);
    }

    public function classRecordsShow(ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        $classRecord->load(['subject', 'program', 'academicTerm.academicYear', 'enrollments.student', 'instructor']);

        $lectureSchedule = $classRecord->lecture_days && $classRecord->lecture_time
            ? "{$classRecord->lecture_days}({$classRecord->lecture_time})"
            : null;
        $labSchedule = $classRecord->lab_days && $classRecord->lab_time
            ? "{$classRecord->lab_days}({$classRecord->lab_time})"
            : null;

        $courseCode = collect([$classRecord->lecture_code, $classRecord->lab_code])
            ->filter()
            ->implode('-');

        $term = $classRecord->academicTerm;
        $semesterLabel = $term
            ? sprintf(
                '%s SEMESTER, %d-%d',
                $term->semester === '1st' ? '1ST' : ($term->semester === '2nd' ? '2ND' : strtoupper($term->semester)),
                $term->academicYear->year_start,
                $term->academicYear->year_end
            )
            : null;

        $settings = Setting::current();

        $students = $classRecord->enrollments
            ->sortBy(fn ($e) => $e->student->full_name, SORT_NATURAL | SORT_FLAG_CASE)
            ->map(function ($enrollment) use ($classRecord) {
                $prelim = $this->grades->periodGrade($classRecord, 'prelim', $enrollment);
                $midterm = $this->grades->periodGrade($classRecord, 'midterm', $enrollment);
                $finals = $this->grades->periodGrade($classRecord, 'finals', $enrollment);
                $overall = $this->grades->overallGrade($prelim, $midterm, $finals);
                $isDropped = $enrollment->dropped_at !== null;

                return [
                    'enrollmentId' => $enrollment->id,
                    'studentNumber' => $enrollment->student->student_number,
                    'fullName' => $enrollment->student->full_name,
                    'isDropped' => $isDropped,
                    'prelim' => $prelim,
                    'midterm' => $midterm,
                    'finals' => $finals,
                    'overall' => $overall,
                    'remarks' => $isDropped ? 'DROPPED' : $this->grades->remarks($overall),
                ];
            })->values();

        return Inertia::render('Instructor/ClassRecords/show', [
            'classRecord' => [
                'id' => $classRecord->id,
                'academicYear' => $semesterLabel,
                'department' => $classRecord->program->department,
                'collegeLogo' => $this->collegeLogo($classRecord),
                'course' => $classRecord->program->code,
                'courseCode' => $courseCode ?: null,
                'courseDescription' => $classRecord->subject->title,
                'schedule' => collect([$lectureSchedule, $labSchedule])->filter()->implode(', ') ?: null,
                'instructor' => $classRecord->instructor->name ?? Auth::user()->name,
                'studentCount' => $classRecord->enrollments->count(),
                'maleCount' => $classRecord->enrollments->where('gender', 'male')->count(),
                'femaleCount' => $classRecord->enrollments->where('gender', 'female')->count(),
            ],
            'gradeSummary' => [
                'periods' => ['prelim', 'midterm', 'finals'],
                'passingGrade' => $settings->passing_grade,
                'students' => $students,
            ],
            'settings' => $this->signatories($classRecord),
        ]);
    }

    public function destroy(Request $request, ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        if (! $request->boolean('confirm')) {
            throw ValidationException::withMessages([
                'confirm' => sprintf(
                    'This will permanently delete "%s" and all %d enrolled student(s), including their grades. This cannot be undone.',
                    $classRecord->subject->title,
                    $classRecord->enrollments()->count()
                ),
            ]);
        }

        DB::transaction(function () use ($classRecord) {
            $studentIds = $classRecord->enrollments()->pluck('student_id');

            $classRecord->enrollments()->delete();
            $classRecord->delete();

            DB::table('students')
                ->whereIn('id', $studentIds)
                ->whereNotIn('id', DB::table('enrollments')->select('student_id'))
                ->delete();
        });

        return redirect()
            ->route('instructor.classes.index')
            ->with('success', 'Class deleted.');
    }

    public function create(Request $request)
    {
        $activeTerm = AcademicTerm::where('is_active', true)->first();

        $semesterByNumber = [1 => '1st', 2 => '2nd', 3 => 'mid_year'];
        $semesterOrder = ['1st', '2nd', 'mid_year'];

        $programIds = Program::pluck('id', 'code')->mapWithKeys(fn ($id, $code) => [strtoupper($code) => $id]);

        $allCurriculum = DB::table('curriculum_entries')
            ->whereNull('retired_at')
            ->where('offered_by_cite', 1)
            ->get()
            ->filter(fn ($entry) => $programIds->has(strtoupper($entry->program)) && isset($semesterByNumber[(int) $entry->semester]))
            ->map(fn ($entry) => [
                'program_id' => $programIds[strtoupper($entry->program)],
                'subject_id' => (int) $entry->id,
                'code' => $entry->code,
                'title' => $entry->title,
                'year_level' => (int) $entry->year_level,
                'semester' => $semesterByNumber[(int) $entry->semester],
                'units' => $entry->units !== null ? (int) $entry->units : null,
                'lec_hours' => $entry->lec !== null ? (int) $entry->lec : null,
                'lab_hours' => $entry->lab !== null ? (int) $entry->lab : null,
            ])
            ->values();

        $curriculum = $activeTerm
            ? $allCurriculum
                ->where('semester', $activeTerm->semester)
                ->sortBy(fn (array $option) => sprintf('%d-%s', $option['year_level'], $option['code']))
                ->values()
            : collect();

        $activeKeys = $curriculum
            ->map(fn (array $option) => $option['program_id'] . '-' . $option['code'])
            ->all();

        $otherCurriculum = $activeTerm
            ? $allCurriculum
                ->where('semester', '!=', $activeTerm->semester)
                ->reject(fn (array $option) => in_array($option['program_id'] . '-' . $option['code'], $activeKeys, true))
                ->sortBy(fn (array $option) => sprintf(
                    '%d-%d-%s',
                    (int) array_search($option['semester'], $semesterOrder, true),
                    $option['year_level'],
                    $option['code']
                ))
                ->unique(fn (array $option) => $option['program_id'] . '-' . $option['code'])
                ->values()
            : collect();

        $takenBlocks = $activeTerm
            ? ClassRecord::with(['subject:id,code', 'instructor:id,name'])
                ->where('academic_term_id', $activeTerm->id)
                ->get(['id', 'subject_id', 'instructor_id', 'program_id', 'year', 'block'])
                ->map(fn (ClassRecord $cr) => [
                    'program_id' => $cr->program_id,
                    'subject_code' => $cr->subject->code,
                    'year' => (int) $cr->year,
                    'block' => (string) $cr->block,
                    'instructor_id' => $cr->instructor_id,
                    'instructor_name' => $cr->instructor->name ?? null,
                ])
                ->values()
            : collect();

        $mySchedule = $activeTerm
            ? ClassRecord::with('subject:id,title')
                ->where('instructor_id', $request->user()->id)
                ->where('academic_term_id', $activeTerm->id)
                ->get(['id', 'subject_id', 'lecture_days', 'lecture_time', 'lab_days', 'lab_time'])
                ->flatMap(function (ClassRecord $cr) {
                    $slots = [];

                    if ($cr->lecture_days && $cr->lecture_time) {
                        $slots[] = [
                            'day' => $cr->lecture_days,
                            'time' => $cr->lecture_time,
                            'label' => "{$cr->subject->title} (Lecture)",
                        ];
                    }

                    if ($cr->lab_days && $cr->lab_time) {
                        $slots[] = [
                            'day' => $cr->lab_days,
                            'time' => $cr->lab_time,
                            'label' => "{$cr->subject->title} (Laboratory)",
                        ];
                    }

                    return $slots;
                })
                ->values()
            : collect();

        $lectureRooms = $this->roomOptions('lecture');
        $labRooms = $this->roomOptions('laboratory');

        return Inertia::render('Instructor/Classes/create', [
            'programs' => Program::orderBy('code')->get([
                'id', 'code', 'name', 'department', 'code_pattern',
                'lecture_rooms', 'lab_rooms', 'lecture_times', 'lab_times',
            ])->each(function (Program $item) use ($lectureRooms, $labRooms) {
                $item->lecture_rooms = $lectureRooms;
                $item->lab_rooms = $labRooms;
            }),
            'curriculumSubjects' => $curriculum,
            'otherCurriculumSubjects' => $otherCurriculum,
            'takenBlocks' => $takenBlocks,
            'mySchedule' => $mySchedule,
            'currentUserId' => $request->user()->id,
            'options' => [
                'days' => self::DAYS,
                'blocks' => array_map('strval', range(1, 15)),
            ],
        ]);
    }

    public function store(Request $request)
    {
        $activeTerm = AcademicTerm::where('is_active', true)->first();

        if (! $activeTerm) {
            return back()->withErrors(['term' => 'There is no active term. Please contact the admin.']);
        }

        $program = Program::find($request->input('program_id'));

        $daysRule = function (string $attribute, mixed $value, \Closure $fail) {
            if ($value !== null && $value !== '' && $this->normalizeDays((string) $value) === null) {
                $fail('Choose valid days.');
            }
        };

        $validated = $request->validate([
            'program_id' => ['required', 'exists:programs,id'],
            'block' => ['required', Rule::in(array_map('strval', range(1, 15)))],

            'subject_id' => [Rule::requiredIf(fn () => ! $request->boolean('custom_subject')), 'nullable', 'integer'],
            'custom_subject' => ['nullable', 'boolean'],
            'custom_code' => [
                Rule::requiredIf(fn () => $request->boolean('custom_subject')),
                'nullable', 'string', 'max:20', 'regex:/^[A-Za-z0-9][A-Za-z0-9 .\-]*$/',
            ],
            'custom_title' => [Rule::requiredIf(fn () => $request->boolean('custom_subject')), 'nullable', 'string', 'max:255'],
            'custom_units' => [Rule::requiredIf(fn () => $request->boolean('custom_subject')), 'nullable', 'integer', 'between:1,9'],
            'custom_year' => [Rule::requiredIf(fn () => $request->boolean('custom_subject')), 'nullable', 'integer', 'between:1,6'],

            'has_lab' => ['nullable', 'boolean'],

            'color' => ['nullable', 'regex:' . self::COLOR_REGEX],

            'lecture_code' => [
                'nullable', 'string', 'max:10',
                Rule::unique('class_records', 'lecture_code')
                    ->where(fn ($q) => $q->where('academic_term_id', $activeTerm->id)),
            ],
            'lecture_days' => ['nullable', $daysRule],
            'lecture_time' => ['nullable', 'string', 'max:50', 'regex:' . self::TIME_RANGE_REGEX],
            'lecture_room' => ['nullable', 'string', 'max:50'],

            'lab_code' => [
                'nullable', 'string', 'max:10',
                Rule::unique('class_records', 'lab_code')
                    ->where(fn ($q) => $q->where('academic_term_id', $activeTerm->id)),
            ],
            'lab_days' => ['nullable', $daysRule],
            'lab_time' => ['nullable', 'string', 'max:50', 'regex:' . self::TIME_RANGE_REGEX],
            'lab_room' => ['nullable', 'string', 'max:50'],

            'students' => ['nullable', 'array'],
            'students.*.full_name' => ['required_with:students', 'string', 'max:255'],
            'students.*.student_number' => ['nullable', 'string', 'max:20'],
            'students.*.gender' => ['nullable', 'in:male,female'],
            'students.*.year_level' => ['nullable', 'max:20'],
            'csv' => ['nullable', 'file', 'mimes:csv,txt,xlsx,xls', 'max:5120'],
        ], [
            'subject_id.required' => 'Pick a course from the list.',
            'custom_code.required' => 'Enter the subject code.',
            'custom_code.regex' => 'Use letters, numbers, spaces, dots or dashes only.',
            'custom_title.required' => 'Enter the subject title.',
            'custom_units.required' => 'Enter the units.',
            'custom_year.required' => 'Pick the year level.',
            'color.regex' => 'Use a color like #1E90FF.',
            'lecture_code.unique' => 'This lecture code is already in use by another class this term.',
            'lab_code.unique' => 'This lab code is already in use by another class this term.',
            'lecture_time.regex' => 'Use a time like 9:00 AM - 11:00 AM.',
            'lab_time.regex' => 'Use a time like 9:00 AM - 11:00 AM.',
        ]);

        $validated['lecture_days'] = $this->normalizeDays($validated['lecture_days'] ?? null);
        $validated['lab_days'] = $this->normalizeDays($validated['lab_days'] ?? null);
        $validated['lecture_room'] = $this->normalizeRoom($validated['lecture_room'] ?? null);
        $validated['lab_room'] = $this->normalizeRoom($validated['lab_room'] ?? null);

        if (strtoupper($program->code ?? '') === 'BSIT') {
            foreach (['lecture_days', 'lab_days'] as $field) {
                if (count($this->dayTokens($validated[$field] ?? null)) > 1) {
                    throw ValidationException::withMessages([$field => 'BSIT classes use one day only.']);
                }
            }
        }

        $classRecord = DB::transaction(function () use ($request, $validated, $activeTerm, $program) {
            if ($request->boolean('custom_subject')) {
                $subject = $this->subjectFromTyped($validated, $request->boolean('has_lab'));
                $yearLevel = (int) $validated['custom_year'];
            } else {
                $entry = DB::table('curriculum_entries')
                    ->where('id', $validated['subject_id'])
                    ->whereNull('retired_at')
                    ->first();

                if (! $entry || strtoupper($entry->program) !== strtoupper($program->code)) {
                    throw ValidationException::withMessages([
                        'subject_id' => 'This subject is not in the curriculum of this program. Ask the admin to add it.',
                    ]);
                }

                $subject = $this->subjectFromEntry($entry);
                $yearLevel = (int) $entry->year_level;
            }

            $existing = ClassRecord::with('instructor')
                ->where('academic_term_id', $activeTerm->id)
                ->where('subject_id', $subject->id)
                ->where('program_id', $validated['program_id'])
                ->where('year', (string) $yearLevel)
                ->where('block', $validated['block'])
                ->first();

            if ($existing) {
                $section = sprintf('%s %s-%s', $program->code, $yearLevel, $validated['block']);

                throw ValidationException::withMessages([
                    'block' => $existing->instructor_id === $request->user()->id
                        ? sprintf('You already handle %s for %s this term.', $subject->title, $section)
                        : sprintf(
                            '%s for %s is already assigned to %s this term.',
                            $subject->title,
                            $section,
                            $existing->instructor->name ?? 'another instructor'
                        ),
                ]);
            }

            $pattern = $program->code_pattern;
            $codeErrors = [];

            foreach (['lecture_code', 'lab_code'] as $field) {
                $value = $validated[$field] ?? null;

                if (! empty($value) && preg_match('/^[A-Za-z]+0+[A-Za-z]*$/', $value)) {
                    $codeErrors[$field] = 'Code cannot be all zeros (e.g. C000, BL00). Use a real code like C001.';
                    continue;
                }

                if ($pattern && ! empty($value) && ! preg_match($pattern, $value)) {
                    $codeErrors[$field] = "Invalid code format for {$program->code}.";
                }
            }

            if ($codeErrors) {
                throw ValidationException::withMessages($codeErrors);
            }

            foreach (['lecture_time', 'lab_time'] as $field) {
                $value = $validated[$field] ?? null;

                if ($value) {
                    $range = $this->parseTimeRange($value);

                    if (! $range || $range['end'] <= $range['start']) {
                        throw ValidationException::withMessages([
                            $field => 'End time must be after the start time.',
                        ]);
                    }
                }
            }

            $hasLab = $request->has('has_lab')
                ? $request->boolean('has_lab')
                : ($subject->lab_hours ?? 0) > 0;

            $newSlots = [];
            if (! empty($validated['lecture_days']) && ! empty($validated['lecture_time'])) {
                $newSlots[] = [
                    'days' => $validated['lecture_days'],
                    'time' => $validated['lecture_time'],
                    'field' => 'lecture_time',
                    'label' => 'Lecture',
                ];
            }
            if ($hasLab && ! empty($validated['lab_days']) && ! empty($validated['lab_time'])) {
                $newSlots[] = [
                    'days' => $validated['lab_days'],
                    'time' => $validated['lab_time'],
                    'field' => 'lab_time',
                    'label' => 'Laboratory',
                ];
            }

            if (count($newSlots) === 2 && $this->sharesDay($newSlots[0]['days'], $newSlots[1]['days'])) {
                $lectureRange = $this->parseTimeRange($newSlots[0]['time']);
                $labRange = $this->parseTimeRange($newSlots[1]['time']);

                if ($lectureRange && $labRange && $this->rangesOverlap($lectureRange, $labRange)) {
                    throw ValidationException::withMessages([
                        'lab_time' => 'Laboratory conflicts with the lecture schedule of this class.',
                    ]);
                }
            }

            if ($newSlots) {
                $existingClasses = ClassRecord::with('subject')
                    ->where('instructor_id', $request->user()->id)
                    ->where('academic_term_id', $activeTerm->id)
                    ->get(['id', 'subject_id', 'lecture_days', 'lecture_time', 'lab_days', 'lab_time']);

                foreach ($newSlots as $slot) {
                    $newRange = $this->parseTimeRange($slot['time']);
                    if (! $newRange) {
                        continue;
                    }

                    foreach ($existingClasses as $cr) {
                        foreach ([['lecture_days', 'lecture_time', 'Lecture'], ['lab_days', 'lab_time', 'Laboratory']] as [$dayField, $timeField, $existingLabel]) {
                            if (! $this->sharesDay($cr->$dayField, $slot['days']) || ! $cr->$timeField) {
                                continue;
                            }

                            $existingRange = $this->parseTimeRange($cr->$timeField);
                            if (! $existingRange || ! $this->rangesOverlap($newRange, $existingRange)) {
                                continue;
                            }

                            throw ValidationException::withMessages([
                                $slot['field'] => sprintf(
                                    '%s conflicts with your %s (%s) on %s at %s.',
                                    $slot['label'],
                                    $cr->subject->title,
                                    $existingLabel,
                                    $slot['days'],
                                    $cr->$timeField
                                ),
                            ]);
                        }
                    }
                }
            }

            $classRecord = ClassRecord::create([
                'subject_id' => $subject->id,
                'instructor_id' => $request->user()->id,
                'academic_term_id' => $activeTerm->id,
                'program_id' => $program->id,
                'year' => (string) $yearLevel,
                'block' => $validated['block'],
                'color' => $this->normalizeColor($validated['color'] ?? null),
                'lecture_code' => $validated['lecture_code'] ?? null,
                'lecture_days' => $validated['lecture_days'] ?? null,
                'lecture_time' => $validated['lecture_time'] ?? null,
                'lecture_room' => $validated['lecture_room'] ?? null,
                'lab_code' => $hasLab ? ($validated['lab_code'] ?? null) : null,
                'lab_days' => $hasLab ? ($validated['lab_days'] ?? null) : null,
                'lab_time' => $hasLab ? ($validated['lab_time'] ?? null) : null,
                'lab_room' => $hasLab ? ($validated['lab_room'] ?? null) : null,
            ]);

            foreach ($validated['students'] ?? [] as $row) {
                $fullName = trim($row['full_name']);
                $studentNumber = ! empty($row['student_number']) ? trim($row['student_number']) : null;
                $gender = ! empty($row['gender']) ? $row['gender'] : null;
                $rowYearLevel = isset($row['year_level']) && $row['year_level'] !== '' ? $row['year_level'] : null;

                $attributes = [
                    'full_name' => $fullName,
                    'year_level' => $rowYearLevel,
                    'gender' => $gender,
                    'program_id' => $program->id,
                    'course' => $program->code,
                ];

                if ($studentNumber) {
                    $student = Student::firstOrNew(['student_number' => $studentNumber]);

                    if (! $student->exists) {
                        $student->fill($attributes);
                    } else {
                        foreach (['year_level', 'gender', 'program_id', 'course'] as $field) {
                            if (blank($student->{$field}) && filled($attributes[$field])) {
                                $student->{$field} = $attributes[$field];
                            }
                        }
                    }

                    $student->save();
                } else {
                    $student = Student::create($attributes);
                }

                $enrollment = Enrollment::firstOrCreate(
                    ['class_record_id' => $classRecord->id, 'student_id' => $student->id],
                    ['gender' => $gender]
                );

                if ($enrollment->gender === null && $gender !== null) {
                    $enrollment->update(['gender' => $gender]);
                }
            }

            if ($request->hasFile('csv')) {
                Excel::import(new StudentsImport($classRecord->id), $request->file('csv'));
            }

            return $classRecord;
        });

        return redirect()
            ->route('instructor.classes.show', $classRecord->id)
            ->with('success', 'Class added.');
    }

    public function updateSignatories(Request $request, ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        $validated = $request->validate([
            'college_dean' => ['sometimes', 'nullable', 'string', 'max:255'],
            'program_head' => ['sometimes', 'nullable', 'string', 'max:255'],
            'university_registrar' => ['sometimes', 'nullable', 'string', 'max:255'],
            'vp_academic_affairs' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $classRecord->update($validated);

        return back()->with('success', 'Signatory updated.');
    }

    public function updateColor(Request $request, ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        $validated = $request->validate([
            'color' => ['nullable', 'regex:' . self::COLOR_REGEX],
        ], [
            'color.regex' => 'Use a color like #1E90FF.',
        ]);

        $classRecord->update([
            'color' => $this->normalizeColor($validated['color'] ?? null),
        ]);

        return back();
    }

    private function normalizeColor(?string $color): ?string
    {
        $color = trim((string) $color);

        return $color === '' ? null : strtoupper($color);
    }

    private function subjectFromEntry(object $entry): Subject
    {
        $subject = Subject::whereRaw('UPPER(code) = ?', [strtoupper($entry->code)])->first() ?? new Subject();

        $subject->forceFill([
            'code' => $subject->exists ? $subject->code : $entry->code,
            'title' => $entry->title,
            'units' => (int) $entry->units,
            'lec_hours' => (int) $entry->lec,
            'lab_hours' => (int) $entry->lab,
        ])->save();

        return $subject;
    }

    private function subjectFromTyped(array $validated, bool $hasLab): Subject
    {
        $code = strtoupper(trim(preg_replace('/\s+/', ' ', $validated['custom_code'])));

        $existing = Subject::whereRaw('UPPER(code) = ?', [$code])->first();

        if ($existing) {
            return $existing;
        }

        $subject = new Subject();

        $subject->forceFill([
            'code' => $code,
            'title' => trim($validated['custom_title']),
            'units' => (int) $validated['custom_units'],
            'lec_hours' => (int) $validated['custom_units'],
            'lab_hours' => $hasLab ? 3 : 0,
        ])->save();

        return $subject;
    }

    private function normalizeRoom(?string $room): ?string
    {
        $room = trim((string) $room);

        return $room === '' ? null : preg_replace('/\s+/', '-', strtoupper($room));
    }

    private function roomOptions(string $type): array
    {
        return DB::table('rooms')
            ->where('is_active', true)
            ->where('type', $type)
            ->orderBy('name')
            ->pluck('name')
            ->map(fn ($name) => str_replace(' ', '-', strtoupper(trim($name))))
            ->unique()
            ->values()
            ->all();
    }

    private function signatoryOptions(ClassRecord $classRecord): array
    {
        $saved = DB::table('signatory_options')
            ->orderBy('name')
            ->get()
            ->groupBy('role')
            ->map(fn ($rows) => $rows->pluck('name')->all());

        $code = strtoupper($classRecord->program->code ?? '');
        $isCite = in_array($code, ['BSIT', 'BLIS'], true);

        return [
            'college_dean' => $isCite ? ($saved['college_dean'] ?? []) : [],
            'program_head' => $saved['program_head_' . strtolower($code)] ?? [],
            'university_registrar' => $saved['university_registrar'] ?? [],
            'vp_academic_affairs' => $saved['vp_academic_affairs'] ?? [],
        ];
    }

    private function signatories(ClassRecord $classRecord): array
    {
        return [
            'collegeDean' => $classRecord->college_dean ?: null,
            'programHead' => $classRecord->program_head ?: null,
            'universityRegistrar' => $classRecord->university_registrar ?: null,
            'vpAcademicAffairs' => $classRecord->vp_academic_affairs ?: null,
        ];
    }

    private function collegeLogo(ClassRecord $classRecord): ?string
    {
        $college = strtoupper(trim($classRecord->program->department ?? ''));

        if ($college === '') {
            return null;
        }

        $path = "/images/colleges-logo/{$college}-logo.png";

        return file_exists(public_path($path)) ? $path : null;
    }

    private function normalizeDays(?string $value): ?string
    {
        $value = trim((string) $value);

        if ($value === '') {
            return null;
        }

        if (! preg_match_all('/su|th|m|t|w|f|s/i', $value, $matches)) {
            return null;
        }

        if (strtolower(implode('', $matches[0])) !== strtolower($value)) {
            return null;
        }

        $canon = ['m' => 'M', 't' => 'T', 'w' => 'W', 'th' => 'Th', 'f' => 'F', 's' => 'S', 'su' => 'Su'];
        $found = array_map(fn ($day) => $canon[strtolower($day)], $matches[0]);

        return implode('', array_filter(self::DAYS, fn ($day) => in_array($day, $found, true)));
    }

    private function dayTokens(?string $value): array
    {
        if (! $value) {
            return [];
        }

        preg_match_all('/su|th|m|t|w|f|s/i', $value, $matches);

        return array_map('strtolower', $matches[0]);
    }

    private function sharesDay(?string $first, ?string $second): bool
    {
        return count(array_intersect($this->dayTokens($first), $this->dayTokens($second))) > 0;
    }

    private function parseTimeRange(string $range): ?array
    {
        if (! preg_match('/^(\d{1,2}):(\d{2})\s*(AM|PM)\s*-\s*(\d{1,2}):(\d{2})\s*(AM|PM)$/i', trim($range), $m)) {
            return null;
        }

        $toMinutes = function ($hour, $minute, $meridiem) {
            $hour = (int) $hour;
            $meridiem = strtoupper($meridiem);
            if ($meridiem === 'PM' && $hour !== 12) {
                $hour += 12;
            }
            if ($meridiem === 'AM' && $hour === 12) {
                $hour = 0;
            }

            return $hour * 60 + (int) $minute;
        };

        return [
            'start' => $toMinutes($m[1], $m[2], $m[3]),
            'end' => $toMinutes($m[4], $m[5], $m[6]),
        ];
    }

    private function rangesOverlap(array $a, array $b): bool
    {
        return $a['start'] < $b['end'] && $b['start'] < $a['end'];
    }
}