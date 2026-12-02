<?php

use App\Http\Controllers\Admin\AcademicYearController;
use App\Http\Controllers\Admin\AdminAccountController;
use App\Http\Controllers\Admin\CurriculumController;
use App\Http\Controllers\Admin\DashboardController;
use App\Http\Controllers\Admin\FacultyController;
use App\Http\Controllers\Admin\RoomController;
use App\Http\Controllers\Admin\SettingsController;
use App\Http\Controllers\Admin\SignatoryOptionController;
use App\Http\Controllers\Admin\StudentController;
use Illuminate\Support\Facades\Route;


Route::middleware(['auth:admin', 'password.changed', 'role:super_admin,program_head,secretary'])
    ->prefix('admin')->name('admin.')->group(function () {
        Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

        Route::get('/academic-years', [AcademicYearController::class, 'index'])->name('academic-years.index');
        Route::post('/academic-years', [AcademicYearController::class, 'store'])->name('academic-years.store');
        Route::delete('/academic-years/{year}', [AcademicYearController::class, 'destroy'])->name('academic-years.destroy');
        Route::post('/academic-years/{year}/terms', [AcademicYearController::class, 'storeTerm'])->name('academic-years.terms.store');
        Route::patch('/terms/{term}/activate', [AcademicYearController::class, 'activate'])->name('terms.activate');
        Route::delete('/terms/{term}', [AcademicYearController::class, 'destroyTerm'])->name('terms.destroy');

        Route::get('/faculty', [FacultyController::class, 'index'])->name('faculty.index');
        Route::get('/faculty/{id}/schedule', [FacultyController::class, 'schedule'])->name('faculty.schedule');
        Route::post('/faculty', [FacultyController::class, 'store'])->name('faculty.store');
        Route::post('/faculty/import', [FacultyController::class, 'import'])->name('faculty.import');
        Route::put('/faculty/{user}', [FacultyController::class, 'update'])->name('faculty.update');
        Route::patch('/faculty/{user}/status', [FacultyController::class, 'toggleStatus'])->name('faculty.status');
        Route::patch('/faculty/{user}/password', [FacultyController::class, 'resetPassword'])->name('faculty.password');
        Route::delete('/faculty/{user}', [FacultyController::class, 'destroy'])->name('faculty.destroy');

        Route::get('/students', [StudentController::class, 'index'])->name('students.index');
        Route::get('/students/{id}/classes', [StudentController::class, 'classes'])->name('students.classes');
        Route::post('/students', [StudentController::class, 'store'])->name('students.store');
        Route::post('/students/import', [StudentController::class, 'import'])->name('students.import');
        Route::patch('/students/{id}/drop', [StudentController::class, 'drop'])->name('students.drop');
        Route::patch('/students/{id}/undrop', [StudentController::class, 'undrop'])->name('students.undrop');
        Route::put('/students/{id}', [StudentController::class, 'update'])->name('students.update');
        Route::delete('/students/{id}', [StudentController::class, 'destroy'])->name('students.destroy');

        Route::get('/rooms', [RoomController::class, 'index'])->name('rooms.index');
        Route::post('/rooms', [RoomController::class, 'store'])->name('rooms.store');
        Route::get('/rooms/{room}', [RoomController::class, 'show'])->name('rooms.show');
        Route::put('/rooms/{room}', [RoomController::class, 'update'])->name('rooms.update');
        Route::patch('/rooms/{room}/availability', [RoomController::class, 'toggleAvailability'])->name('rooms.availability');
        Route::delete('/rooms/{room}', [RoomController::class, 'destroy'])->name('rooms.destroy');

        // Curriculum: read-only for everyone in this group
        Route::get('/curriculum', [CurriculumController::class, 'index'])->name('curriculum.index');
        Route::get('/curriculum/download/{format}', [CurriculumController::class, 'export'])->name('curriculum.download');

        Route::get('/settings', [SettingsController::class, 'edit'])->name('settings.edit');
        Route::put('/settings', [SettingsController::class, 'update'])->name('settings.update');
        Route::post('/signatories', [SignatoryOptionController::class, 'store'])->name('signatories.store');
        Route::delete('/signatories/{id}', [SignatoryOptionController::class, 'destroy'])->name('signatories.destroy');
    });


Route::middleware(['auth:admin', 'password.changed', 'role:super_admin,program_head'])
    ->prefix('admin')->name('admin.')->group(function () {
        Route::post('/curriculum', [CurriculumController::class, 'store'])->name('curriculum.store');
        Route::post('/curriculum/new', [CurriculumController::class, 'newCurriculum'])->name('curriculum.new');
        Route::put('/curriculum/header', [CurriculumController::class, 'updateHeader'])->name('curriculum.header');
        Route::post('/curriculum/versions', [CurriculumController::class, 'saveVersion'])->name('curriculum.versions.store');
        Route::post('/curriculum/versions/{id}/activate', [CurriculumController::class, 'activateVersion'])->name('curriculum.versions.activate');
        Route::delete('/curriculum/versions/{id}', [CurriculumController::class, 'deleteVersion'])->name('curriculum.versions.destroy');
        Route::post('/curriculum/versions/{id}/entries', [CurriculumController::class, 'draftStore'])->name('curriculum.draft.store');
        Route::put('/curriculum/versions/{id}/entries/{index}', [CurriculumController::class, 'draftUpdate'])->name('curriculum.draft.update');
        Route::delete('/curriculum/versions/{id}/entries/{index}', [CurriculumController::class, 'draftDestroy'])->name('curriculum.draft.destroy');
        Route::put('/curriculum/{id}', [CurriculumController::class, 'update'])->name('curriculum.update');
        Route::patch('/curriculum/{id}/retire', [CurriculumController::class, 'retire'])->name('curriculum.retire');
        Route::patch('/curriculum/{id}/restore', [CurriculumController::class, 'restore'])->name('curriculum.restore');
        Route::delete('/curriculum/{id}', [CurriculumController::class, 'destroy'])->name('curriculum.destroy');
    });


Route::middleware(['auth:admin', 'password.changed', 'role:super_admin'])
    ->prefix('admin')->name('admin.')->group(function () {
        Route::get('/admins', [AdminAccountController::class, 'index'])->name('admins.index');
        Route::post('/admins', [AdminAccountController::class, 'store'])->name('admins.store');
        Route::patch('/admins/{admin}/role', [AdminAccountController::class, 'updateRole'])->name('admins.role');
        Route::patch('/admins/{admin}/status', [AdminAccountController::class, 'toggle'])->name('admins.toggle');
        Route::delete('/admins/{admin}', [AdminAccountController::class, 'destroy'])->name('admins.destroy');
    });