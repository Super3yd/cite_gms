<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Inertia\Inertia;

class AcademicYearController extends Controller
{
    private const SEMESTERS = ['1st', '2nd', 'mid_year'];

    private const LABELS = [
        '1st' => '1st Semester',
        '2nd' => '2nd Semester',
        'mid_year' => 'Mid-Year',
    ];

    public function index()
    {
        $years = DB::table('academic_years')->orderByDesc('year_start')->get();
        $terms = DB::table('academic_terms')->get()->groupBy('academic_year_id');
        $classCounts = DB::table('class_records')
            ->select('academic_term_id', DB::raw('COUNT(*) as total'))
            ->groupBy('academic_term_id')
            ->pluck('total', 'academic_term_id');

        $rows = $years->map(function ($year) use ($terms, $classCounts) {
            $yearTerms = ($terms->get($year->id) ?? collect())
                ->sortBy(fn ($t) => array_search($t->semester, self::SEMESTERS, true))
                ->values()
                ->map(fn ($t) => [
                    'id' => $t->id,
                    'semester' => $t->semester,
                    'label' => self::LABELS[$t->semester] ?? $t->semester,
                    'isActive' => (bool) $t->is_active,
                    'classCount' => (int) ($classCounts[$t->id] ?? 0),
                ]);

            return [
                'id' => $year->id,
                'yearStart' => $year->year_start,
                'yearEnd' => $year->year_end,
                'isCurrent' => $yearTerms->contains('isActive', true),
                'classCount' => $yearTerms->sum('classCount'),
                'terms' => $yearTerms,
                'missing' => collect(self::SEMESTERS)
                    ->reject(fn ($s) => $yearTerms->contains('semester', $s))
                    ->map(fn ($s) => ['semester' => $s, 'label' => self::LABELS[$s]])
                    ->values(),
            ];
        })->values();

        return Inertia::render('Admin/AcademicYears/index', [
            'years' => $rows,
            'suggestedStart' => (int) ($years->max('year_end') ?? now()->year),
        ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'year_start' => ['required', 'integer', 'between:2000,2100', 'unique:academic_years,year_start'],
            'semesters' => ['required', 'array', 'min:1'],
            'semesters.*' => [Rule::in(self::SEMESTERS)],
            'make_active' => ['nullable', 'boolean'],
        ]);

        DB::transaction(function () use ($data) {
            $now = now();

            $yearId = DB::table('academic_years')->insertGetId([
                'year_start' => $data['year_start'],
                'year_end' => $data['year_start'] + 1,
                'created_at' => $now,
                'updated_at' => $now,
            ]);

            $firstTermId = null;

            foreach (self::SEMESTERS as $semester) {
                if (! in_array($semester, $data['semesters'], true)) {
                    continue;
                }

                $termId = DB::table('academic_terms')->insertGetId([
                    'academic_year_id' => $yearId,
                    'semester' => $semester,
                    'is_active' => false,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                $firstTermId ??= $termId;
            }

            $noActiveTerm = ! DB::table('academic_terms')->where('is_active', true)->exists();

            if ($firstTermId && (! empty($data['make_active']) || $noActiveTerm)) {
                DB::table('academic_terms')->update(['is_active' => false]);
                DB::table('academic_terms')->where('id', $firstTermId)->update(['is_active' => true]);
            }
        });

        return back();
    }

    public function storeTerm(Request $request, int $year)
    {
        abort_unless(DB::table('academic_years')->where('id', $year)->exists(), 404);

        $data = $request->validate([
            'semester' => ['required', Rule::in(self::SEMESTERS)],
        ]);

        $exists = DB::table('academic_terms')
            ->where('academic_year_id', $year)
            ->where('semester', $data['semester'])
            ->exists();

        if ($exists) {
            return back()->withErrors(['academic_years' => 'That term already exists for this school year.']);
        }

        $now = now();

        DB::table('academic_terms')->insert([
            'academic_year_id' => $year,
            'semester' => $data['semester'],
            'is_active' => false,
            'created_at' => $now,
            'updated_at' => $now,
        ]);

        return back();
    }

    public function activate(int $term)
    {
        abort_unless(DB::table('academic_terms')->where('id', $term)->exists(), 404);

        DB::transaction(function () use ($term) {
            DB::table('academic_terms')->update(['is_active' => false]);
            DB::table('academic_terms')->where('id', $term)->update(['is_active' => true, 'updated_at' => now()]);
        });

        return back();
    }

    public function destroyTerm(int $term)
    {
        $row = DB::table('academic_terms')->where('id', $term)->first();

        abort_unless($row !== null, 404);

        if ($row->is_active) {
            return back()->withErrors(['academic_years' => 'This is the active term. Set another term active before deleting it.']);
        }

        if (DB::table('class_records')->where('academic_term_id', $term)->exists()) {
            return back()->withErrors(['academic_years' => 'This term already has classes, so it can\'t be deleted.']);
        }

        DB::table('academic_terms')->where('id', $term)->delete();

        return back();
    }

    public function destroy(int $year)
    {
        abort_unless(DB::table('academic_years')->where('id', $year)->exists(), 404);

        $termIds = DB::table('academic_terms')->where('academic_year_id', $year)->pluck('id');

        if (DB::table('academic_terms')->whereIn('id', $termIds)->where('is_active', true)->exists()) {
            return back()->withErrors(['academic_years' => 'This school year has the active term. Set another term active before deleting it.']);
        }

        if (DB::table('class_records')->whereIn('academic_term_id', $termIds)->exists()) {
            return back()->withErrors(['academic_years' => 'This school year already has classes, so it can\'t be deleted.']);
        }

        DB::transaction(function () use ($year, $termIds) {
            DB::table('academic_terms')->whereIn('id', $termIds)->delete();
            DB::table('academic_years')->where('id', $year)->delete();
        });

        return back();
    }
}