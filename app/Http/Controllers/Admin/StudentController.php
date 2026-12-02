<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class StudentController extends Controller
{
    private function programs()
    {
        return DB::table('programs')
            ->whereIn('code', ['BSIT', 'BLIS'])
            ->orderBy('code')
            ->get(['id', 'code']);
    }

    public function index(Request $request)
    {
        $termId = $request->term_id
            ?: DB::table('academic_terms')->where('is_active', true)->value('id');

        $students = DB::table('enrollments')
            ->join('class_records', 'class_records.id', '=', 'enrollments.class_record_id')
            ->join('students', 'students.id', '=', 'enrollments.student_id')
            ->leftJoin('programs', 'programs.id', '=', 'class_records.program_id')
            ->where('class_records.academic_term_id', $termId)
            ->when($request->search, fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('students.full_name', 'like', "%{$s}%")
                ->orWhere('students.student_number', 'like', "%{$s}%")))
            ->when($request->program_id, fn ($q, $p) => $q->where('class_records.program_id', $p))
            ->when($request->year_level, fn ($q, $y) => $q->where('students.year_level', $y))
            ->groupBy('students.id', 'students.student_number', 'students.full_name', 'students.year_level', 'students.dropped_at')
            ->when($request->status === 'active', fn ($q) => $q->havingRaw(
                'students.dropped_at IS NULL AND COUNT(enrollments.id) > COUNT(enrollments.dropped_at)'
            ))
            ->when($request->status === 'dropped', fn ($q) => $q->havingRaw(
                'students.dropped_at IS NOT NULL OR COUNT(enrollments.id) = COUNT(enrollments.dropped_at)'
            ))
            ->orderBy('students.full_name')
            ->select(
                'students.id',
                'students.student_number',
                'students.full_name',
                'students.year_level',
                DB::raw('MAX(class_records.program_id) as program_id'),
                DB::raw('MAX(programs.code) as program'),
                DB::raw('COALESCE(MAX(enrollments.gender), MAX(students.gender)) as gender'),
                DB::raw('COALESCE(students.dropped_at, CASE WHEN COUNT(enrollments.id) = COUNT(enrollments.dropped_at) THEN MAX(enrollments.dropped_at) END) as dropped_at'),
                DB::raw('COUNT(enrollments.id) as total_classes'),
                DB::raw('COUNT(enrollments.dropped_at) as dropped_classes')
            )
            ->paginate(20)
            ->withQueryString();

        return Inertia::render('Admin/Students/Index', [
            'students' => $students,
            'programs' => $this->programs(),
            'filters' => $request->only('search', 'program_id', 'year_level', 'status', 'term_id'),
        ]);
    }

    public function classes(Request $request, int $id): JsonResponse
    {
        abort_unless(DB::table('students')->where('id', $id)->exists(), 404);

        $termQuery = DB::table('academic_terms')
            ->leftJoin('academic_years', 'academic_years.id', '=', 'academic_terms.academic_year_id')
            ->select('academic_terms.id', 'academic_terms.semester', 'academic_years.year_start', 'academic_years.year_end');

        $term = $request->term_id
            ? $termQuery->where('academic_terms.id', $request->term_id)->first()
            : $termQuery->where('academic_terms.is_active', true)->first();

        if (! $term) {
            return response()->json(['term' => null, 'classes' => []]);
        }

        $semester = match ((string) $term->semester) {
            '1', '1st' => '1st Semester',
            '2', '2nd' => '2nd Semester',
            '3', 'mid_year' => 'Mid-year',
            default => (string) $term->semester,
        };

        $termLabel = $term->year_start && $term->year_end
            ? "{$semester}, A.Y. {$term->year_start}–{$term->year_end}"
            : $semester;

        $classes = DB::table('enrollments')
            ->join('class_records', 'class_records.id', '=', 'enrollments.class_record_id')
            ->join('subjects', 'subjects.id', '=', 'class_records.subject_id')
            ->leftJoin('instructors', 'instructors.id', '=', 'class_records.instructor_id')
            ->leftJoin('programs', 'programs.id', '=', 'class_records.program_id')
            ->where('enrollments.student_id', $id)
            ->where('class_records.academic_term_id', $term->id)
            ->orderBy('subjects.code')
            ->select(
                'class_records.id',
                'subjects.code as subject_code',
                'subjects.title as subject_title',
                'programs.code as program_code',
                'class_records.year',
                'class_records.block',
                'instructors.name as instructor',
                'class_records.lecture_code',
                'class_records.lecture_days',
                'class_records.lecture_time',
                'class_records.lecture_room',
                'class_records.lab_code',
                'class_records.lab_days',
                'class_records.lab_time',
                'class_records.lab_room',
                'enrollments.dropped_at'
            )
            ->get()
            ->map(function ($r) {
                $rooms = array_values(array_unique(array_filter([$r->lecture_room, $r->lab_room])));
                $section = trim(($r->program_code ?? '') . ' ' . ($r->year ?? '') . ($r->block ? "-{$r->block}" : ''));

                return [
                    'id' => $r->id,
                    'subject_code' => $r->subject_code,
                    'subject_title' => $r->subject_title,
                    'section' => $section !== '' ? $section : null,
                    'instructor' => $r->instructor,
                    'room' => $rooms ? implode(', ', $rooms) : null,
                    'lecture_code' => $r->lecture_code,
                    'lecture_days' => $r->lecture_days,
                    'lecture_time' => $r->lecture_time,
                    'lecture_room' => $r->lecture_room,
                    'lab_code' => $r->lab_code,
                    'lab_days' => $r->lab_days,
                    'lab_time' => $r->lab_time,
                    'lab_room' => $r->lab_room,
                    'dropped' => $r->dropped_at !== null,
                ];
            })
            ->values();

        return response()->json(['term' => $termLabel, 'classes' => $classes]);
    }

    public function drop(int $id)
    {
        abort_unless(DB::table('students')->where('id', $id)->exists(), 404);

        DB::transaction(function () use ($id) {
            $now = now();

            DB::table('students')->where('id', $id)->update(['dropped_at' => $now]);

            DB::table('enrollments')
                ->where('student_id', $id)
                ->whereNull('dropped_at')
                ->update(['dropped_at' => $now]);
        });

        return back()->with('success', 'Student dropped from all classes.');
    }

    public function undrop(int $id)
    {
        abort_unless(DB::table('students')->where('id', $id)->exists(), 404);

        DB::transaction(function () use ($id) {
            $droppedAt = DB::table('students')->where('id', $id)->value('dropped_at');
            $termId = DB::table('academic_terms')->where('is_active', true)->value('id');

            DB::table('enrollments')
                ->where('student_id', $id)
                ->where(function ($q) use ($droppedAt, $termId) {
                    $q->whereIn('class_record_id', DB::table('class_records')->where('academic_term_id', $termId)->select('id'));

                    if ($droppedAt) {
                        $q->orWhere('dropped_at', $droppedAt);
                    }
                })
                ->update(['dropped_at' => null]);

            DB::table('students')->where('id', $id)->update(['dropped_at' => null]);
        });

        return back()->with('success', 'Student restored.');
    }
}