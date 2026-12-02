<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\Enrollment;
use App\Models\Grade;
use App\Services\TermEditGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;

class EnrollmentController extends Controller
{
    public function __construct(private TermEditGuard $termGuard) {}

    public function update(Request $request, Enrollment $enrollment)
    {
        abort_unless($enrollment->classRecord->instructor_id === Auth::id(), 403);

        if (! $this->termGuard->termIsActive($enrollment->classRecord)) {
            return back()->withErrors([
                'enrollment' => 'This class is from a past term, so its student list is locked.',
            ]);
        }

        $data = $request->validate([
            'full_name' => ['required', 'string', 'max:255'],
            'student_number' => ['nullable', 'digits:8', 'unique:students,student_number,' . $enrollment->student_id],
            'year_level' => ['nullable', 'integer', 'between:1,5'],
            'gender' => ['nullable', 'in:male,female'],
            'course' => ['nullable', 'string', 'max:20'],
        ]);

        $usedByOtherInstructor = Enrollment::where('student_id', $enrollment->student_id)
            ->whereHas('classRecord', fn ($q) => $q->where('instructor_id', '!=', Auth::id()))
            ->exists();

        if ($usedByOtherInstructor) {
            abort(403, 'This student is also enrolled in another instructor\'s class. Ask the admin to edit their details.');
        }

        $gender = $data['gender'] ?? null;

        $studentData = [
            'full_name' => $data['full_name'],
            'student_number' => $data['student_number'] ?? null,
            'year_level' => $data['year_level'] ?? null,
            'gender' => $gender,
        ];

        if ($request->has('course')) {
            $course = trim((string) ($data['course'] ?? ''));
            $studentData['course'] = $course !== '' ? strtoupper($course) : null;
        }

        $enrollment->student()->update($studentData);

        Enrollment::where('student_id', $enrollment->student_id)->update(['gender' => $gender]);

        return back();
    }

    public function destroy(Enrollment $enrollment)
    {
        abort_unless($enrollment->classRecord->instructor_id === Auth::id(), 403);

        if (! $this->termGuard->termIsActive($enrollment->classRecord)) {
            return back()->withErrors([
                'enrollment' => 'This class is from a past term, so its student list is locked.',
            ]);
        }

        $hasGrades = Grade::where('enrollment_id', $enrollment->id)
            ->where(fn ($q) => $q->whereNotNull('raw_score')->orWhereNotNull('attendance_code'))
            ->exists();

        if ($hasGrades) {
            return back()->withErrors([
                'enrollment' => 'This student already has encoded grades. Use Drop instead so the grades are kept.',
            ]);
        }

        DB::transaction(function () use ($enrollment) {
            $studentId = $enrollment->student_id;

            $enrollment->delete();

            if (! Enrollment::where('student_id', $studentId)->exists()) {
                DB::table('students')->where('id', $studentId)->delete();
            }
        });

        return back();
    }
}