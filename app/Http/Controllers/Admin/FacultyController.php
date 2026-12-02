<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\FacultyCredentialsMail;
use App\Models\User;
use App\Support\NameFormatter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Maatwebsite\Excel\Concerns\ToArray;
use Maatwebsite\Excel\Facades\Excel;

class FacultyController extends Controller
{
    public function index(Request $request)
    {
        $faculty = User::query()
            ->where('role', 'instructor')
            ->when($request->search, fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('name', 'like', "%{$s}%")
                ->orWhere('email', 'like', "%{$s}%")
                ->orWhere('faculty_id', 'like', "%{$s}%")
                ->orWhere('given_name', 'like', "%{$s}%")
                ->orWhere('last_name', 'like', "%{$s}%")))
            ->when($request->program, fn ($q, $p) => $q->where('program', $p))
            ->when($request->status === 'active', fn ($q) => $q->where('is_active', true))
            ->when($request->status === 'inactive', fn ($q) => $q->where('is_active', false))
            ->orderBy('last_name')
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString()
            ->through(fn ($u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'program' => $u->program,
                'is_active' => (bool) $u->is_active,
                'faculty_id' => $u->faculty_id,
                'given_name' => $u->given_name,
                'middle_initial' => $u->middle_initial,
                'last_name' => $u->last_name,
                'extension_name' => $u->extension_name,
            ]);

        return Inertia::render('Admin/Faculty/Index', [
            'faculty' => $faculty,
            'filters' => $request->only('search', 'program', 'status'),
        ]);
    }

    public function schedule(Request $request, int $id): JsonResponse
    {
        abort_unless(DB::table('instructors')->where('id', $id)->exists(), 404);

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

        $classes = DB::table('class_records')
            ->join('subjects', 'subjects.id', '=', 'class_records.subject_id')
            ->leftJoin('programs', 'programs.id', '=', 'class_records.program_id')
            ->where('class_records.instructor_id', $id)
            ->where('class_records.academic_term_id', $term->id)
            ->orderBy('subjects.code')
            ->select(
                'class_records.id',
                'subjects.code as subject_code',
                'subjects.title as subject_title',
                'programs.code as program_code',
                'class_records.year',
                'class_records.block',
                'class_records.lecture_code',
                'class_records.lecture_days',
                'class_records.lecture_time',
                'class_records.lecture_room',
                'class_records.lab_code',
                'class_records.lab_days',
                'class_records.lab_time',
                'class_records.lab_room',
                DB::raw('(SELECT COUNT(*) FROM enrollments WHERE enrollments.class_record_id = class_records.id AND enrollments.dropped_at IS NULL) as student_count')
            )
            ->get()
            ->map(function ($r) {
                $section = trim(($r->program_code ?? '') . ' ' . ($r->year ?? '') . ($r->block ? "-{$r->block}" : ''));

                return [
                    'id' => $r->id,
                    'subject_code' => $r->subject_code,
                    'subject_title' => $r->subject_title,
                    'section' => $section !== '' ? $section : null,
                    'student_count' => (int) $r->student_count,
                    'lecture_code' => $r->lecture_code,
                    'lecture_days' => $r->lecture_days,
                    'lecture_time' => $r->lecture_time,
                    'lecture_room' => $r->lecture_room,
                    'lab_code' => $r->lab_code,
                    'lab_days' => $r->lab_days,
                    'lab_time' => $r->lab_time,
                    'lab_room' => $r->lab_room,
                ];
            })
            ->values();

        return response()->json(['term' => $termLabel, 'classes' => $classes]);
    }

    public function store(Request $request)
    {
        $request->merge(NameFormatter::faculty($request->all()));

        $data = $this->validated($request);

        $plain = $this->generatePassword();

        $user = $this->createInstructor($data, $plain);

        if ($this->sendCredentials($user, $plain)) {
            return back()->with('success', "Faculty member added. Login details were emailed to {$user->email}.");
        }

        return back()->with('success', "Faculty member added, but the email could not be sent. Temporary password: {$plain}");
    }

    public function update(Request $request, User $user)
    {
        $this->ensureInstructor($user);

        $request->merge(NameFormatter::faculty($request->all()));

        $data = $this->validated($request, $user->id);

        $user->faculty_id = $data['faculty_id'];
        $user->given_name = $data['given_name'];
        $user->middle_initial = $data['middle_initial'] ?? null;
        $user->last_name = $data['last_name'];
        $user->extension_name = $data['extension_name'] ?? null;
        $user->name = $this->composeName($data);
        $user->email = $data['email'];
        $user->program = $data['program'] ?? null;
        $user->save();

        return back()->with('success', 'Faculty member updated.');
    }

    public function toggleStatus(User $user)
    {
        $this->ensureInstructor($user);

        if ($user->id === Auth::id()) {
            return back()->with('error', 'You cannot deactivate your own account.');
        }

        $user->is_active = ! $user->is_active;
        $user->save();

        return back()->with('success', $user->is_active ? 'Account activated.' : 'Account deactivated.');
    }

    public function resetPassword(Request $request, User $user)
    {
        $this->ensureInstructor($user);

        $data = $request->validate(['password' => ['required', 'string', 'min:8']]);

        $user->password = Hash::make($data['password']);
        $user->must_change_password = true;
        $user->save();

        return back()->with('success', 'Password reset. The instructor must change it on next sign-in.');
    }

    public function destroy(User $user)
    {
        $this->ensureInstructor($user);

        if ($user->id === Auth::id()) {
            return back()->with('error', 'You cannot delete your own account.');
        }

        try {
            $user->delete();
        } catch (\Throwable $e) {
            return back()->with('error', 'This instructor still has class records. Deactivate the account instead.');
        }

        return back()->with('success', 'Faculty member deleted.');
    }

    public function import(Request $request)
    {
        $request->validate(['file' => ['required', 'file', 'mimes:xlsx,xls,csv,txt', 'max:5120']]);

        $sheets = Excel::toArray(new class implements ToArray {
            public function array(array $array)
            {
            }
        }, $request->file('file'));

        $rows = $sheets[0] ?? [];
        $header = null;
        $headerIndex = null;

        foreach ($rows as $i => $row) {
            $cells = array_map(
                fn ($c) => strtolower(trim(preg_replace('/^\xEF\xBB\xBF/', '', (string) $c))),
                $row
            );

            if (in_array('faculty_id', $cells, true) && in_array('email', $cells, true)) {
                $header = $cells;
                $headerIndex = $i;
                break;
            }
        }

        if ($header === null || ! in_array('full_name', $header, true)) {
            return back()->with('error', 'Could not find the template headings (faculty_id, full_name, email). Download the template again and keep the heading row unchanged.');
        }

        $created = 0;
        $emailFailed = [];
        $skipped = [];

        foreach (array_slice($rows, $headerIndex + 1, null, true) as $i => $row) {
            $data = [];
            foreach ($header as $j => $key) {
                if ($key !== '') {
                    $data[$key] = trim((string) ($row[$j] ?? ''));
                }
            }

            if (collect($data)->every(fn ($v) => $v === '')) {
                continue;
            }

            $data['faculty_id'] = preg_replace('/\.0+$/', '', (string) ($data['faculty_id'] ?? ''));

            $parts = NameFormatter::splitFacultyName($data['full_name'] ?? '');

            if ($parts['given_name'] === '' || $parts['last_name'] === '') {
                $skipped[] = 'Row ' . ($i + 1) . ': name must be "Last Name, Given Name M.I. Extension".';
                continue;
            }

            $data = NameFormatter::faculty(array_merge($data, $parts));

            $validator = Validator::make($data, [
                'faculty_id' => ['required', 'string', 'max:30', Rule::unique(User::class, 'faculty_id')],
                'given_name' => ['required', 'string', 'max:100'],
                'middle_initial' => ['nullable', 'string', 'max:5'],
                'last_name' => ['required', 'string', 'max:100'],
                'extension_name' => ['nullable', 'string', 'max:10'],
                'email' => ['required', 'email', 'max:255', Rule::unique(User::class, 'email')],
            ]);

            if ($validator->fails()) {
                $skipped[] = 'Row ' . ($i + 1) . ': ' . $validator->errors()->first();
                continue;
            }

            $clean = $validator->validated();
            $clean['program'] = null;
            $plain = $this->generatePassword();

            $user = $this->createInstructor($clean, $plain);
            $created++;

            if (! $this->sendCredentials($user, $plain)) {
                $emailFailed[] = $user->email;
            }
        }

        $message = "Imported {$created} instructor(s).";

        if ($emailFailed) {
            $message .= ' Email could not be sent to: ' . implode(', ', array_slice($emailFailed, 0, 5)) . '.';
        }

        $response = back()->with('success', $message);

        if ($skipped) {
            $response->with('error', 'Skipped ' . count($skipped) . ' row(s). ' . implode(' | ', array_slice($skipped, 0, 5)));
        }

        return $response;
    }

    private function validated(Request $request, ?int $ignoreId = null): array
    {
        return $request->validate([
            'faculty_id' => ['required', 'string', 'max:30', Rule::unique(User::class, 'faculty_id')->ignore($ignoreId)],
            'given_name' => ['required', 'string', 'max:100'],
            'middle_initial' => ['nullable', 'string', 'max:5'],
            'last_name' => ['required', 'string', 'max:100'],
            'extension_name' => ['nullable', 'string', 'max:10'],
            'email' => ['required', 'email', 'max:255', Rule::unique(User::class, 'email')->ignore($ignoreId)],
            'program' => ['nullable', Rule::in(['BSIT', 'BLIS'])],
        ]);
    }

    private function createInstructor(array $data, string $plainPassword): User
    {
        $user = new User();
        $user->faculty_id = $data['faculty_id'];
        $user->given_name = $data['given_name'];
        $user->middle_initial = $data['middle_initial'] ?? null;
        $user->last_name = $data['last_name'];
        $user->extension_name = $data['extension_name'] ?? null;
        $user->name = $this->composeName($data);
        $user->email = $data['email'];
        $user->program = $data['program'] ?? null;
        $user->password = Hash::make($plainPassword);
        $user->role = 'instructor';
        $user->is_active = true;
        $user->must_change_password = true;
        $user->email_verified_at = now();
        $user->save();

        return $user;
    }

    private function composeName(array $data): string
    {
        $initial = trim((string) ($data['middle_initial'] ?? ''));
        $initial = $initial !== '' ? rtrim($initial, '.') . '.' : '';

        $rest = collect([
            trim((string) $data['given_name']),
            $initial,
            trim((string) ($data['extension_name'] ?? '')),
        ])->filter()->implode(' ');

        return collect([trim((string) $data['last_name']), $rest])->filter()->implode(', ');
    }

    private function generatePassword(): string
    {
        $alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
        $password = '';

        for ($i = 0; $i < 10; $i++) {
            $password .= $alphabet[random_int(0, strlen($alphabet) - 1)];
        }

        return $password;
    }

    private function sendCredentials(User $user, string $plainPassword): bool
    {
        try {
            Mail::to($user->email)->send(new FacultyCredentialsMail($user, $plainPassword));

            return true;
        } catch (\Throwable $e) {
            report($e);

            return false;
        }
    }

    private function ensureInstructor(User $user): void
    {
        abort_unless($user->role === 'instructor', 404);
    }
}