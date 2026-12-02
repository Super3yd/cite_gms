<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\ClassRecord;
use App\Models\Enrollment;
use Illuminate\Http\Request;

class EnrollmentDropController extends Controller
{
    public function drop(Request $request, ClassRecord $classRecord, Enrollment $enrollment)
    {
        $this->authorizeEnrollment($request, $classRecord, $enrollment);

        if ($enrollment->dropped_at === null) {
            $enrollment->forceFill(['dropped_at' => now()])->save();
        }

        return back();
    }

    public function restore(Request $request, ClassRecord $classRecord, Enrollment $enrollment)
    {
        $this->authorizeEnrollment($request, $classRecord, $enrollment);

        $enrollment->forceFill(['dropped_at' => null])->save();

        return back();
    }

    private function authorizeEnrollment(Request $request, ClassRecord $classRecord, Enrollment $enrollment): void
    {
        abort_unless($classRecord->instructor_id === $request->user()->id, 403);
        abort_unless($enrollment->class_record_id === $classRecord->id, 404);
    }
}