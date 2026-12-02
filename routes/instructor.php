<?php

use App\Http\Controllers\Instructor\AttendanceMonitoringController;
use App\Http\Controllers\Instructor\ClassRecordController;
use App\Http\Controllers\Instructor\EnrollmentController;
use App\Http\Controllers\Instructor\EnrollmentDropController;
use App\Http\Controllers\Instructor\GradeEncodingController;
use App\Http\Controllers\Instructor\GradingItemController;
use App\Http\Controllers\Instructor\RoomController;
use App\Http\Controllers\Instructor\StudentController;
use App\Http\Controllers\Instructor\StudentManagementController;
use App\Http\Controllers\Instructor\TermViewController;
use App\Http\Middleware\EnsureClassTermIsActive;
use App\Http\Middleware\EnsureViewingActiveTerm;
use App\Http\Middleware\ForcePasswordChange;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'role:instructor', ForcePasswordChange::class])->prefix('instructor')->name('instructor.')->group(function () {

    Route::post('/term/view', [TermViewController::class, 'update'])->name('term.view');
    Route::delete('/term/view', [TermViewController::class, 'reset'])->name('term.reset');

    Route::get('/classes', [ClassRecordController::class, 'index'])->name('classes.index');
    Route::get('/classes/create', [ClassRecordController::class, 'create'])
        ->middleware(EnsureViewingActiveTerm::class)
        ->name('classes.create');
    Route::post('/classes', [ClassRecordController::class, 'store'])
        ->middleware(EnsureViewingActiveTerm::class)
        ->name('classes.store');
    Route::get('/classes/{classRecord}', [ClassRecordController::class, 'show'])->name('classes.show');
    Route::delete('/classes/{classRecord}', [ClassRecordController::class, 'destroy'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('classes.destroy');
    Route::patch('/classes/{classRecord}/signatories', [ClassRecordController::class, 'updateSignatories'])->name('classes.signatories.update');
    Route::patch('/classes/{classRecord}/color', [ClassRecordController::class, 'updateColor'])->name('classes.color');

    Route::post('/classes/{classRecord}/students', [StudentController::class, 'store'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('classes.students.store');
    Route::post('/classes/{classRecord}/students/import', [StudentController::class, 'import'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('classes.students.import');
    Route::patch('/enrollments/{enrollment}', [EnrollmentController::class, 'update'])->name('enrollments.update');
    Route::delete('/enrollments/{enrollment}', [EnrollmentController::class, 'destroy'])->name('enrollments.destroy');
    Route::patch('/classes/{classRecord}/enrollments/{enrollment}/drop', [EnrollmentDropController::class, 'drop'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('classes.enrollments.drop');
    Route::patch('/classes/{classRecord}/enrollments/{enrollment}/restore', [EnrollmentDropController::class, 'restore'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('classes.enrollments.restore');

    Route::get('/students', [StudentManagementController::class, 'index'])->name('students.index');

    Route::get('/class-records', [ClassRecordController::class, 'classRecordsIndex'])->name('class-records.index');
    Route::get('/class-records/{classRecord}', [ClassRecordController::class, 'classRecordsShow'])->name('class-records.show');

    Route::get('/attendance-monitoring', [AttendanceMonitoringController::class, 'index'])->name('attendance-monitoring.index');
    Route::get('/classes/{classRecord}/attendance-monitoring', [AttendanceMonitoringController::class, 'show'])->name('classes.attendance-monitoring');

    Route::get('/grade-encoding', [GradeEncodingController::class, 'index'])->name('grade-encoding.index');
    Route::post('/grade-encoding/save', [GradeEncodingController::class, 'save'])->name('grade-encoding.save');

    Route::get('/classes/{classRecord}/grades/{period}', [GradeEncodingController::class, 'show'])
        ->name('classes.grades.show');
    Route::get('/classes/{classRecord}/grades/{period}/settings', [GradeEncodingController::class, 'settings'])
        ->name('classes.grading.settings');
    Route::post('/classes/{classRecord}/grades/{period}/weights', [GradeEncodingController::class, 'saveWeights'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('classes.grading.weights');
    Route::get('/classes/{classRecord}/grades/{period}/{type}/encode', [GradeEncodingController::class, 'encode'])
        ->name('classes.grading.encode');

    Route::post('/classes/{classRecord}/grading-components/{component}/attendance-scale', [GradeEncodingController::class, 'updateAttendanceScale'])
        ->middleware(EnsureClassTermIsActive::class)
        ->name('grading-components.attendance-scale.update');

    Route::post('/grading-components/{component}/items', [GradingItemController::class, 'store'])
        ->name('grading-components.items.store');
    Route::put('/grading-items/{gradingItem}', [GradingItemController::class, 'update'])
        ->name('grading-items.update');
    Route::delete('/grading-items/{gradingItem}', [GradingItemController::class, 'destroy'])
        ->name('grading-items.destroy');

    Route::get('/rooms', [RoomController::class, 'index'])->name('rooms.index');
    Route::get('/rooms/{room}', [RoomController::class, 'show'])->name('rooms.show');
});