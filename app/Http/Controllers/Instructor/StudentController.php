<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Concerns\HasTermsProp;
use App\Http\Controllers\Controller;
use App\Imports\StudentsImport;
use App\Models\ClassRecord;
use App\Models\Enrollment;
use App\Models\Student;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Maatwebsite\Excel\Facades\Excel;

class StudentController extends Controller
{
    use HasTermsProp;

    public function index(ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);
        [$terms, $selectedTermId] = $this->termsProp();

        $classRecord->load(['subject', 'program']);

        $enrollments = $classRecord->enrollments()
            ->with('student')
            ->get()
            ->sortBy(fn ($e) => $e->student->full_name)
            ->values()
            ->map(fn ($e) => [
                'enrollmentId' => $e->id,
                'studentId' => $e->student_id,
                'studentNumber' => $e->student->student_number,
                'fullName' => $e->student->full_name,
                'yearLevel' => $e->student->year_level,
                'gender' => $e->gender ?? $e->student->gender,
                'isDropped' => $e->dropped_at !== null,
            ]);

        return Inertia::render('Instructor/Classes/Students', [
            'classRecord' => [
                'id' => $classRecord->id,
                'subjectCode' => $classRecord->subject->code ?? null,
                'subjectTitle' => $classRecord->subject->title ?? null,
                'courseCode' => $classRecord->program->code ?? null,
                'section' => sprintf('%s %s - Block %s', $classRecord->program->code, $classRecord->year, $classRecord->block),
            ],
            'enrollments' => $enrollments,
            'terms' => $terms,
            'selectedTermId' => $selectedTermId,
        ]);
    }

    public function store(Request $request, ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'student_number' => ['nullable', 'digits:8'],
            'year_level' => ['nullable', 'integer', 'between:1,5'],
            'gender' => ['nullable', 'in:male,female'],
        ]);

        DB::transaction(function () use ($data, $classRecord) {
            $student = ! empty($data['student_number'])
                ? Student::where('student_number', $data['student_number'])->first()
                : null;

            if (! $student) {
                $student = Student::create([
                    'full_name' => $data['full_name'],
                    'student_number' => $data['student_number'] ?? null,
                    'year_level' => $data['year_level'] ?? null,
                    'gender' => $data['gender'] ?? null,
                    'program_id' => $classRecord->program_id,
                ]);
            }

            $alreadyEnrolled = Enrollment::where('class_record_id', $classRecord->id)
                ->where('student_id', $student->id)
                ->exists();

            if ($alreadyEnrolled) {
                throw ValidationException::withMessages([
                    'student_number' => 'This student is already in this class.',
                ]);
            }

            $gender = $data['gender']
                ?? $student->gender
                ?? Enrollment::where('student_id', $student->id)->whereNotNull('gender')->value('gender');

            if ($gender && ! $student->gender) {
                $student->update(['gender' => $gender]);
            }

            Enrollment::create([
                'class_record_id' => $classRecord->id,
                'student_id' => $student->id,
                'gender' => $gender,
            ]);
        });

        return back();
    }

    public function import(Request $request, ClassRecord $classRecord)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt,xlsx,xls', 'max:5120'],
        ]);

        Excel::import(new StudentsImport($classRecord->id), $request->file('file'));

        return back();
    }
}