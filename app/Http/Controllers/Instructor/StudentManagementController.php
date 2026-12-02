<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Concerns\HasTermsProp;
use App\Http\Controllers\Controller;
use App\Models\ClassRecord;
use Illuminate\Support\Facades\Auth;
use Inertia\Inertia;

class StudentManagementController extends Controller
{
    use HasTermsProp;

    public function index()
    {
        [$terms, $selectedTermId] = $this->termsProp();

        $classes = ClassRecord::where('instructor_id', Auth::id())
            ->where('academic_term_id', $selectedTermId)
            ->with(['subject', 'program', 'enrollments.student'])
            ->get();

        $subjectOptions = $classes
            ->pluck('subject')
            ->filter()
            ->unique('id')
            ->map(fn ($s) => ['code' => $s->code, 'title' => $s->title])
            ->sortBy('code')
            ->values();

        $classOptions = $classes
            ->map(fn ($cr) => [
                'id' => $cr->id,
                'subjectCode' => $cr->subject->code ?? null,
                'subjectTitle' => $cr->subject->title ?? null,
                'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
                'block' => $cr->block,
                'yearLevel' => $cr->year,
            ])
            ->sortBy('courseCode')
            ->values();

        $rows = $classes
            ->flatMap(fn ($cr) => $cr->enrollments->map(fn ($e) => [
                'enrollmentId' => $e->id,
                'studentId' => $e->student_id,
                'studentNumber' => $e->student->student_number,
                'fullName' => $e->student->full_name,
                'yearLevel' => $e->student->year_level,
                'gender' => $e->gender ?? $e->student->gender,
                'isDropped' => $e->dropped_at !== null,
                'classId' => $cr->id,
                'subjectCode' => $cr->subject->code ?? null,
                'subjectTitle' => $cr->subject->title ?? null,
                'courseCode' => collect([$cr->lecture_code, $cr->lab_code])->filter()->implode('-') ?: null,
                'block' => $cr->block,
                'section' => trim(sprintf('%s %s-%s', $cr->program->code ?? '', $cr->year, $cr->block)),
            ]))
            ->sortBy('fullName')
            ->values();

        $requestedClassId = (int) request()->query('class');
        $selectedClassId = $requestedClassId && $classes->contains('id', $requestedClassId) ? $requestedClassId : null;

        return Inertia::render('Instructor/StudentManagement/Index', [
            'rows' => $rows,
            'subjectOptions' => $subjectOptions,
            'classOptions' => $classOptions,
            'selectedClassId' => $selectedClassId,
            'terms' => $terms,
            'selectedTermId' => $selectedTermId,
        ]);
    }
}