<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

class DashboardController extends Controller
{
    private const SEMESTER_LABELS = [
        '1st' => '1st Semester',
        '2nd' => '2nd Semester',
        'mid_year' => 'Mid-Year',
    ];

    public function index()
    {
        $term = DB::table('academic_terms as t')
            ->join('academic_years as y', 'y.id', '=', 't.academic_year_id')
            ->where('t.is_active', true)
            ->select('t.id', 't.semester', 'y.year_start', 'y.year_end')
            ->first();

        $isSuperAdmin = $this->currentAdmin()?->role === 'super_admin';

        // Only a super admin sees "Manage admins". The route check keeps the page
        // working until the admins page and its route exist.
        $canManageAdmins = $isSuperAdmin && Route::has('admin.admins.index');

        return Inertia::render('Admin/Dashboard', [
            'activeTerm' => $term ? [
                'id' => $term->id,
                'semester' => self::SEMESTER_LABELS[$term->semester] ?? $term->semester,
                'schoolYear' => "{$term->year_start}–{$term->year_end}",
            ] : null,
            'isSuperAdmin' => $isSuperAdmin,
            'canManageAdmins' => $canManageAdmins,
            'stats' => [
                'instructors' => DB::table('instructors')->where('role', 'instructor')->count(),
                'admins' => $canManageAdmins ? DB::table('admins')->count() : null,
                'students' => $term ? $this->enrolledStudentCount($term->id) : 0,
                'classes' => $term
                    ? DB::table('class_records')->where('academic_term_id', $term->id)->count()
                    : 0,
            ],
            'programs' => $this->programSnapshots($term?->id),
            'readiness' => $this->readiness(),
        ]);
    }

          
    private function currentAdmin()
    {
        $guard = config('auth.guards.admin') ? 'admin' : null;

        return Auth::guard($guard)->user();
    }

    private function enrolledStudentCount(int $termId): int
    {
        return DB::table('enrollments')
            ->join('class_records', 'class_records.id', '=', 'enrollments.class_record_id')
            ->where('class_records.academic_term_id', $termId)
            ->distinct()
            ->count('enrollments.student_id');
    }

    private function programSnapshots(?int $termId): array
    {
        return DB::table('programs')
            ->whereIn('code', ['BSIT', 'BLIS'])
            ->orderBy('code')
            ->get(['id', 'code', 'name'])
            ->map(function ($p) use ($termId) {
                $base = fn () => DB::table('enrollments')
                    ->join('class_records', 'class_records.id', '=', 'enrollments.class_record_id')
                    ->join('students', 'students.id', '=', 'enrollments.student_id')
                    ->where('class_records.academic_term_id', $termId)
                    ->where('class_records.program_id', $p->id);

                $byYear = $termId
                    ? $base()
                        ->whereNotNull('students.year_level')
                        ->groupBy('students.year_level')
                        ->selectRaw('students.year_level as year_level, COUNT(DISTINCT enrollments.student_id) as total')
                        ->pluck('total', 'year_level')
                        ->all()
                    : [];

                $total = $termId
                    ? $base()->distinct()->count('enrollments.student_id')
                    : 0;

                return [
                    'code' => $p->code,
                    'name' => $p->name,
                    'students' => $total,
                    'byYear' => array_map('intval', $byYear),
                    'subjects' => DB::table('curriculum_subjects')->where('program_id', $p->id)->count(),
                ];
            })
            ->values()
            ->all();
    }

    private function readiness(): array
    {
        $settings = DB::table('settings')->first();
        $missingSignatories = collect(['college_dean', 'program_head', 'university_registrar', 'vp_academic_affairs'])
            ->filter(fn ($k) => blank($settings->{$k} ?? null))
            ->count();

        $emptyCurricula = DB::table('programs')
            ->whereIn('code', ['BSIT', 'BLIS'])
            ->whereNotExists(fn ($q) => $q->select(DB::raw(1))
                ->from('curriculum_subjects')
                ->whereColumn('curriculum_subjects.program_id', 'programs.id'))
            ->pluck('code');

        return [
            [
                'label' => 'Signatories incomplete',
                'ok' => $missingSignatories === 0,
                'detail' => "{$missingSignatories} of 4 names missing. They appear on printed class records.",
                'href' => 'admin.settings.edit',
            ],
            [
                'label' => 'Curriculum not loaded',
                'ok' => $emptyCurricula->isEmpty(),
                'detail' => 'No subjects for ' . $emptyCurricula->implode(' and ') . '.',
                'href' => 'admin.curriculum.index',
            ],
            [
                'label' => 'No rooms added',
                'ok' => DB::table('rooms')->where('is_active', true)->exists(),
                'detail' => 'Add at least one lecture room or laboratory.',
                'href' => 'admin.rooms.index',
            ],
        ];
    }
}