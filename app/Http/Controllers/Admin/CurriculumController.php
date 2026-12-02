<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Services\CurriculumExporter;
use App\Services\CurriculumSync;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class CurriculumController extends Controller
{
    private const SUMMARY_LABELS = [
        'general' => 'General Education Core Courses',
        'major' => 'Major/Field of Specialization',
        'elective' => 'IT Electives',
        'mandated' => 'Mandated Subjects',
        'other' => 'Other Requirements (ORATA, GEC Electives)',
    ];

    public function __construct(private CurriculumSync $sync, private CurriculumExporter $exporter) {}

    private function authorizeProgram(string $program): void
    {
        $admin = request()->user();

        abort_unless(
            $admin && $admin->canEditProgram($program),
            403,
            'You can only change the curriculum of your assigned program.'
        );
    }

    private function programs(): array
    {
        return [
            'BSIT' => [
                'degree' => 'Bachelor of Science in Information Technology (BSIT)',
                'sub' => ['(CMO No. 25 Series 2015)'],
                'notes' => [
                    2 => 'Note: (Diploma in Associate in Computer Technology may apply by the student upon completing the two-year program.)',
                ],
                'signatories' => [
                    ['label' => 'Checked by:', 'source' => 'program_head_bsit', 'title' => 'Program Head, BSIT'],
                    ['label' => 'Noted by:', 'source' => 'college_dean', 'title' => 'College Dean'],
                ],
            ],
            'BLIS' => [
                'degree' => 'Bachelor of Library and Information Science (BLIS)',
                'sub' => ['Curriculum CMO No. 24 s2015'],
                'notes' => [],
                'signatories' => [
                    ['label' => 'Prepared by:', 'source' => 'program_head_blis', 'title' => 'Program Head, BLIS'],
                    ['label' => 'Checked and Verified:', 'source' => 'college_dean', 'title' => 'Dean, CITE'],
                    ['label' => 'Noted:', 'source' => 'vp_academic_affairs', 'title' => 'Office of the Vice President for Academic Affairs'],
                ],
            ],
        ];
    }

    private function headerFor(string $code): array
    {
        $config = $this->programs()[$code];
        $stored = DB::table('curriculum_headers')->where('program', $code)->first();

        return [
            'degree' => $stored ? $stored->degree : $config['degree'],
            'cmo' => $stored ? $stored->cmo : ($config['sub'][0] ?? ''),
        ];
    }

    private function schoolYearLine(): ?string
    {
        $year = DB::table('academic_terms as t')
            ->join('academic_years as y', 'y.id', '=', 't.academic_year_id')
            ->where('t.is_active', true)
            ->select('y.year_start', 'y.year_end')
            ->first();

        return $year ? "S.Y. {$year->year_start}-{$year->year_end}" : null;
    }

    private function snapshot(string $program, ?string $label = null): int
    {
        $header = $this->headerFor($program);

        $entries = DB::table('curriculum_entries')
            ->where('program', $program)
            ->whereNull('retired_at')
            ->orderBy('year_level')
            ->orderBy('semester')
            ->orderBy('sort_order')
            ->get(['year_level', 'semester', 'code', 'title', 'units', 'lec', 'lab', 'prerequisite', 'category', 'offered_by_cite'])
            ->map(fn ($e) => (array) $e)
            ->values();

        return DB::table('curriculum_versions')->insertGetId([
            'program' => $program,
            'status' => 'saved',
            'label' => $label ?: ($header['cmo'] ?: 'Original'),
            'degree' => $header['degree'],
            'cmo' => $header['cmo'],
            'school_year' => $this->schoolYearLine(),
            'entries' => $entries->toJson(),
            'created_at' => now(),
            'updated_at' => now(),
        ]);
    }

    private function ensureOriginal(string $program): void
    {
        if (! DB::table('curriculum_versions')->where('program', $program)->where('status', 'saved')->exists()) {
            $this->snapshot($program);
        }
    }

    private function summarise(Collection $entries): array
    {
        $categorised = $entries->where('retired', false)->whereNotNull('category');
        $summary = [];

        foreach (self::SUMMARY_LABELS as $key => $label) {
            $units = (int) $categorised->where('category', $key)->sum('units');

            if ($units > 0) {
                $summary[] = ['label' => $label, 'units' => $units];
            }
        }

        return [$summary, $categorised->isNotEmpty() ? (int) $categorised->sum('units') : null];
    }

    private function build(Request $request): array
    {
        $programs = $this->programs();
        $code = strtoupper((string) $request->program);
        $code = array_key_exists($code, $programs) ? $code : 'BSIT';
        $config = $programs[$code];

        $version = $request->filled('version')
            ? DB::table('curriculum_versions')->where('id', (int) $request->version)->where('program', $code)->first()
            : null;

        if ($version) {
            $degree = $version->degree;
            $cmo = $version->cmo;
            $schoolYear = $version->school_year;

            $entries = collect(json_decode($version->entries, true))
                ->values()
                ->map(fn ($e, $i) => [
                    'id' => $i + 1,
                    'year_level' => (int) $e['year_level'],
                    'semester' => (int) $e['semester'],
                    'code' => $e['code'],
                    'title' => $e['title'],
                    'units' => (int) $e['units'],
                    'lec' => (int) $e['lec'],
                    'lab' => (int) $e['lab'],
                    'prerequisite' => $e['prerequisite'] ?? null,
                    'category' => $e['category'] ?? null,
                    'offered_by_cite' => (bool) $e['offered_by_cite'],
                    'retired' => false,
                    'classes' => 0,
                ]);
        } else {
            $header = $this->headerFor($code);
            $degree = $header['degree'];
            $cmo = $header['cmo'];
            $schoolYear = $this->schoolYearLine();

            $entries = DB::table('curriculum_entries as ce')
                ->where('ce.program', $code)
                ->orderBy('ce.year_level')
                ->orderBy('ce.semester')
                ->orderBy('ce.sort_order')
                ->select(
                    'ce.id',
                    'ce.year_level',
                    'ce.semester',
                    'ce.code',
                    'ce.title',
                    'ce.units',
                    'ce.lec',
                    'ce.lab',
                    'ce.prerequisite',
                    'ce.category',
                    'ce.offered_by_cite',
                    'ce.retired_at'
                )
                ->selectRaw('(SELECT COUNT(*) FROM class_records cr JOIN subjects s ON s.id = cr.subject_id WHERE s.code = ce.code) as classes')
                ->get()
                ->map(fn ($e) => [
                    'id' => $e->id,
                    'year_level' => (int) $e->year_level,
                    'semester' => (int) $e->semester,
                    'code' => $e->code,
                    'title' => $e->title,
                    'units' => (int) $e->units,
                    'lec' => (int) $e->lec,
                    'lab' => (int) $e->lab,
                    'prerequisite' => $e->prerequisite,
                    'category' => $e->category,
                    'offered_by_cite' => (bool) $e->offered_by_cite,
                    'retired' => $e->retired_at !== null,
                    'classes' => (int) $e->classes,
                ])
                ->values();
        }

        $settings = DB::table('settings')->first();

        $signatories = array_map(fn ($s) => [
            'label' => $s['label'],
            'name' => (string) ($settings->{$s['source']} ?? ''),
            'title' => $s['title'],
        ], $config['signatories']);

        [$summary, $summaryTotal] = $this->summarise($entries);

        $versions = DB::table('curriculum_versions')
            ->where('program', $code)
            ->orderByDesc('id')
            ->get(['id', 'label', 'status', 'created_at'])
            ->map(fn ($v) => [
                'id' => $v->id,
                'label' => $v->label,
                'draft' => $v->status === 'draft',
                'created_at' => Carbon::parse($v->created_at)->format('M j, Y'),
            ])
            ->values();

        return [
            'code' => $code,
            'programs' => array_keys($programs),
            'degree' => $degree,
            'cmo' => $cmo,
            'currentCmo' => $this->headerFor($code)['cmo'],
            'headerLines' => array_values(array_filter([$cmo, $schoolYear])),
            'notes' => $config['notes'],
            'entries' => $entries,
            'summary' => $summary,
            'summaryTotal' => $summaryTotal,
            'signatories' => $signatories,
            'versions' => $versions,
            'version' => $version ? ['id' => $version->id, 'label' => $version->label, 'draft' => $version->status === 'draft'] : null,
        ];
    }

    public function index(Request $request)
    {
        $d = $this->build($request);

        return Inertia::render('Admin/Curriculum/Index', [
            'program' => $d['code'],
            'programs' => $d['programs'],
            'canEdit' => (bool) $request->user()?->canEditProgram($d['code']),
            'header' => ['degree' => $d['degree'], 'cmo' => $d['cmo'], 'sub' => $d['headerLines']],
            'currentCmo' => $d['currentCmo'],
            'notes' => (object) $d['notes'],
            'entries' => $d['entries'],
            'summary' => $d['summary'],
            'summaryTotal' => $d['summaryTotal'],
            'signatories' => $d['signatories'],
            'versions' => $d['versions'],
            'version' => $d['version'],
        ]);
    }

    public function export(Request $request, string $format)
    {
        abort_unless(in_array($format, ['pdf', 'docx', 'xlsx'], true), 404);

        return $this->exporter->{$format}($this->build($request));
    }

    public function updateHeader(Request $request)
    {
        $data = $request->validate([
            'program' => ['required', Rule::in(array_keys($this->programs()))],
            'degree' => ['required', 'string', 'max:255'],
            'cmo' => ['required', 'string', 'max:255'],
            'version_id' => ['nullable', 'integer'],
        ]);

        $program = $data['program'];
        $this->authorizeProgram($program);
        $newCmo = trim($data['cmo']);

        if (! empty($data['version_id'])) {
            $draft = DB::table('curriculum_versions')
                ->where('id', $data['version_id'])
                ->where('program', $program)
                ->where('status', 'draft')
                ->first();

            abort_unless($draft, 404);

            DB::table('curriculum_versions')->where('id', $draft->id)->update([
                'degree' => trim($data['degree']),
                'cmo' => $newCmo,
                'label' => $newCmo,
                'updated_at' => now(),
            ]);

            return back()->with('success', 'Header updated.');
        }

        $currentCmo = $this->headerFor($program)['cmo'];

        $savesVersion = $newCmo !== $currentCmo && $currentCmo !== '';

        if ($savesVersion) {
            $this->snapshot($program);
        } else {
            $this->ensureOriginal($program);
        }

        DB::table('curriculum_headers')->updateOrInsert(
            ['program' => $program],
            ['degree' => trim($data['degree']), 'cmo' => $newCmo, 'updated_at' => now(), 'created_at' => now()]
        );

        return back()->with('success', $savesVersion
            ? "Header updated. The previous curriculum {$currentCmo} was saved as a version."
            : 'Header updated.');
    }

    public function newCurriculum(Request $request)
    {
        $data = $request->validate([
            'program' => ['required', Rule::in(array_keys($this->programs()))],
        ]);

        $this->authorizeProgram($data['program']);

        $header = $this->headerFor($data['program']);

        $id = DB::table('curriculum_versions')->insertGetId([
            'program' => $data['program'],
            'status' => 'draft',
            'label' => 'New curriculum',
            'degree' => $header['degree'],
            'cmo' => '',
            'school_year' => $this->schoolYearLine(),
            'entries' => '[]',
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return redirect()
            ->route('admin.curriculum.index', ['program' => $data['program'], 'version' => $id])
            ->with('success', 'New curriculum draft created. Add its subjects, then set it as active.');
    }

    public function activateVersion(int $id)
    {
        $version = DB::table('curriculum_versions')->where('id', $id)->first();
        abort_unless($version, 404);

        $program = $version->program;
        $this->authorizeProgram($program);
        $incoming = collect(json_decode($version->entries, true) ?: []);

        if ($incoming->isEmpty()) {
            return back()->with('error', 'Add at least one subject before setting this curriculum as active.');
        }

        $touched = [];
        $retired = [];

        DB::transaction(function () use ($version, $program, $incoming, &$touched, &$retired) {
            $hasActive = DB::table('curriculum_entries')
                ->where('program', $program)
                ->whereNull('retired_at')
                ->exists();

            if ($hasActive) {
                $this->snapshot($program);
            }

            $existing = DB::table('curriculum_entries')->where('program', $program)->get()->keyBy('code');
            $orders = [];

            foreach ($incoming as $e) {
                $slot = ((int) $e['year_level']).'-'.((int) $e['semester']);
                $orders[$slot] = ($orders[$slot] ?? 0) + 1;

                $payload = [
                    'program' => $program,
                    'code' => $e['code'],
                    'title' => $e['title'],
                    'year_level' => (int) $e['year_level'],
                    'semester' => (int) $e['semester'],
                    'units' => (int) $e['units'],
                    'lec' => (int) $e['lec'],
                    'lab' => (int) $e['lab'],
                    'prerequisite' => $e['prerequisite'] ?? null,
                    'category' => $e['category'] ?? null,
                    'offered_by_cite' => (bool) ($e['offered_by_cite'] ?? true),
                    'sort_order' => $orders[$slot],
                    'retired_at' => null,
                    'updated_at' => now(),
                ];

                $row = $existing->get($e['code']);

                if ($row) {
                    DB::table('curriculum_entries')->where('id', $row->id)->update($payload);
                    $touched[] = $row->id;
                } else {
                    $touched[] = DB::table('curriculum_entries')->insertGetId($payload + ['created_at' => now()]);
                }
            }

            $retired = $existing
                ->filter(fn ($r) => $r->retired_at === null && ! in_array($r->id, $touched, true))
                ->pluck('id')
                ->all();

            if ($retired) {
                DB::table('curriculum_entries')->whereIn('id', $retired)->update(['retired_at' => now(), 'updated_at' => now()]);
            }

            DB::table('curriculum_headers')->updateOrInsert(
                ['program' => $program],
                ['degree' => $version->degree, 'cmo' => $version->cmo, 'updated_at' => now(), 'created_at' => now()]
            );

            DB::table('curriculum_versions')->where('id', $version->id)->delete();
        });

        foreach (array_merge($touched, $retired) as $entryId) {
            $this->sync->syncOne($entryId);
        }

        $name = $version->cmo !== '' ? $version->cmo : $version->label;

        return redirect()
            ->route('admin.curriculum.index', ['program' => $program])
            ->with('success', "{$name} is now the active curriculum.");
    }

    private function draftOrFail(int $id): object
    {
        $draft = DB::table('curriculum_versions')->where('id', $id)->where('status', 'draft')->first();
        abort_unless($draft, 404);

        $this->authorizeProgram($draft->program);

        return $draft;
    }

    private function saveDraftEntries(int $id, Collection $entries): void
    {
        DB::table('curriculum_versions')->where('id', $id)->update([
            'entries' => $entries->values()->toJson(),
            'updated_at' => now(),
        ]);
    }

    private function draftEntry(array $data): array
    {
        return array_intersect_key($data, array_flip([
            'year_level', 'semester', 'code', 'title', 'units', 'lec', 'lab', 'prerequisite', 'category', 'offered_by_cite',
        ]));
    }

    public function draftStore(Request $request, int $id)
    {
        $draft = $this->draftOrFail($id);
        $data = $this->validated($request);
        $entries = collect(json_decode($draft->entries, true) ?: []);

        if ($entries->contains(fn ($e) => strcasecmp($e['code'], $data['code']) === 0)) {
            throw ValidationException::withMessages(['code' => 'This course code already exists in this draft.']);
        }

        $entries->push($this->draftEntry($data));
        $this->saveDraftEntries($id, $entries);

        return back()->with('success', 'Subject added.');
    }

    public function draftUpdate(Request $request, int $id, int $index)
    {
        $draft = $this->draftOrFail($id);
        $data = $this->validated($request);
        $entries = collect(json_decode($draft->entries, true) ?: []);

        abort_unless($entries->has($index), 404);

        if ($entries->contains(fn ($e, $i) => $i !== $index && strcasecmp($e['code'], $data['code']) === 0)) {
            throw ValidationException::withMessages(['code' => 'This course code already exists in this draft.']);
        }

        $entries->put($index, $this->draftEntry($data));
        $this->saveDraftEntries($id, $entries);

        return back()->with('success', 'Subject updated.');
    }

    public function draftDestroy(int $id, int $index)
    {
        $draft = $this->draftOrFail($id);
        $entries = collect(json_decode($draft->entries, true) ?: []);

        abort_unless($entries->has($index), 404);

        $entries->forget($index);
        $this->saveDraftEntries($id, $entries);

        return back()->with('success', 'Subject removed.');
    }

    public function saveVersion(Request $request)
    {
        $data = $request->validate([
            'program' => ['required', Rule::in(array_keys($this->programs()))],
        ]);

        $this->authorizeProgram($data['program']);

        $this->snapshot($data['program']);

        return back()->with('success', 'Version saved.');
    }

    public function deleteVersion(int $id)
    {
        $version = DB::table('curriculum_versions')->where('id', $id)->first();
        abort_unless($version, 404);

        $this->authorizeProgram($version->program);

        DB::table('curriculum_versions')->where('id', $id)->delete();

        return redirect()
            ->route('admin.curriculum.index', ['program' => $version->program])
            ->with('success', 'Version deleted.');
    }

    public function store(Request $request)
    {
        $data = $this->validated($request);

        $this->authorizeProgram($data['program']);

        $existing = DB::table('curriculum_entries')
            ->where('program', $data['program'])
            ->where('code', $data['code'])
            ->first();

        if ($existing && $existing->retired_at === null) {
            throw ValidationException::withMessages(['code' => "This course code already exists in {$data['program']}."]);
        }

        $this->ensureOriginal($data['program']);

        $order = (int) DB::table('curriculum_entries')
            ->where('program', $data['program'])
            ->where('year_level', $data['year_level'])
            ->where('semester', $data['semester'])
            ->max('sort_order');

        if ($existing) {
            DB::table('curriculum_entries')->where('id', $existing->id)->update($data + [
                'sort_order' => $order + 1,
                'retired_at' => null,
                'updated_at' => now(),
            ]);

            $id = $existing->id;
        } else {
            $id = DB::table('curriculum_entries')->insertGetId($data + [
                'sort_order' => $order + 1,
                'created_at' => now(),
                'updated_at' => now(),
            ]);
        }

        $this->sync->syncOne($id);

        return back()->with('success', 'Subject added.');
    }

    public function update(Request $request, int $id)
    {
        $old = DB::table('curriculum_entries')->where('id', $id)->first();
        abort_unless($old, 404);

        $data = $this->validated($request);

        $this->authorizeProgram($old->program);
        $this->authorizeProgram($data['program']);

        $this->assertCodeIsFree($data['program'], $data['code'], $id);
        $this->ensureOriginal($old->program);

        DB::table('curriculum_entries')->where('id', $id)->update($data + ['updated_at' => now()]);

        $changed = $old->program !== $data['program'] || $old->code !== $data['code'];

        $this->sync->syncOne($id, $changed ? $old->program : null, $changed ? $old->code : null);

        $classes = $this->classCount($old->code);

        if ($changed && $classes > 0) {
            return back()->with('success', "Subject updated. {$classes} existing class(es) keep the old code; new classes use the new one.");
        }

        return back()->with('success', 'Subject updated.');
    }

    public function retire(int $id)
    {
        $entry = DB::table('curriculum_entries')->where('id', $id)->first();
        abort_unless($entry, 404);

        $this->authorizeProgram($entry->program);
        $this->ensureOriginal($entry->program);

        DB::table('curriculum_entries')->where('id', $id)->update(['retired_at' => now(), 'updated_at' => now()]);

        $this->sync->syncOne($id);

        $classes = $this->classCount($entry->code);

        return back()->with('success', $classes > 0
            ? "Subject retired. {$classes} existing class(es) keep it, but instructors can no longer pick it for new classes."
            : 'Subject retired.');
    }

    public function restore(int $id)
    {
        $entry = DB::table('curriculum_entries')->where('id', $id)->first();
        abort_unless($entry, 404);

        $this->authorizeProgram($entry->program);
        $this->ensureOriginal($entry->program);

        DB::table('curriculum_entries')->where('id', $id)->update(['retired_at' => null, 'updated_at' => now()]);

        $this->sync->syncOne($id);

        return back()->with('success', 'Subject restored.');
    }

    public function destroy(int $id)
    {
        $entry = DB::table('curriculum_entries')->where('id', $id)->first();
        abort_unless($entry, 404);

        $this->authorizeProgram($entry->program);

        $classes = $this->classCount($entry->code);

        if ($classes > 0) {
            return back()->with('error', "{$classes} class(es) use this subject. Retire it instead of deleting.");
        }

        $this->ensureOriginal($entry->program);

        $this->sync->unlink($entry->program, $entry->code);

        DB::table('curriculum_entries')->where('id', $id)->delete();

        return back()->with('success', 'Subject deleted.');
    }

    private function validated(Request $request): array
    {
        $data = $request->validate([
            'program' => ['required', Rule::in(array_keys($this->programs()))],
            'code' => ['required', 'string', 'max:30'],
            'title' => ['required', 'string', 'max:255'],
            'year_level' => ['required', 'integer', 'between:1,5'],
            'semester' => ['required', 'integer', 'between:1,3'],
            'units' => ['required', 'integer', 'between:0,12'],
            'lec' => ['required', 'integer', 'between:0,20'],
            'lab' => ['required', 'integer', 'between:0,20'],
            'prerequisite' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', Rule::in(array_keys(self::SUMMARY_LABELS))],
            'offered_by_cite' => ['required', 'boolean'],
        ]);

        $data['code'] = trim($data['code']);
        $data['title'] = trim($data['title']);
        $data['year_level'] = (int) $data['year_level'];
        $data['semester'] = (int) $data['semester'];
        $data['units'] = (int) $data['units'];
        $data['lec'] = (int) $data['lec'];
        $data['lab'] = (int) $data['lab'];
        $data['prerequisite'] = isset($data['prerequisite']) && trim($data['prerequisite']) !== '' ? trim($data['prerequisite']) : null;
        $data['category'] = $data['category'] ?? null;
        $data['offered_by_cite'] = (bool) $data['offered_by_cite'];

        return $data;
    }

    private function assertCodeIsFree(string $program, string $code, ?int $ignoreId = null): void
    {
        $exists = DB::table('curriculum_entries')
            ->where('program', $program)
            ->where('code', $code)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists();

        if ($exists) {
            throw ValidationException::withMessages(['code' => "This course code already exists in {$program}."]);
        }
    }

    private function classCount(string $code): int
    {
        return (int) DB::table('class_records')
            ->join('subjects', 'subjects.id', '=', 'class_records.subject_id')
            ->where('subjects.code', $code)
            ->count();
    }
}