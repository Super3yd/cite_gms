<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\AdminCredentialsMail;
use App\Models\Admin;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use Throwable;

class AdminAccountController extends Controller
{
    private const CITE_PROGRAMS = ['BSIT', 'BLIS'];

    private const ROLE_LABELS = [
        'super_admin' => 'Super Administrator',
        'program_head' => 'Program Head',
        'secretary' => 'College Secretary',
    ];

    public function index(Request $request): Response
    {
        $this->authorizeSuperAdmin($request);

        $admins = Admin::query()
            ->leftJoin('admins as creator', 'creator.id', '=', 'admins.created_by_admin_id')
            ->leftJoin('programs', 'programs.id', '=', 'admins.program_id')
            ->orderByRaw("admins.role = 'super_admin' desc")
            ->orderBy('admins.name')
            ->get([
                'admins.id',
                'admins.name',
                'admins.email',
                'admins.role',
                'admins.program_id',
                'admins.is_active',
                'admins.created_at',
                'creator.name as created_by',
                'programs.code as program_code',
            ])
            ->map(fn ($a) => [
                'id' => $a->id,
                'name' => $a->name,
                'email' => $a->email,
                'role' => $a->role,
                'program_id' => $a->program_id,
                'program' => $a->program_code,
                'is_active' => (bool) $a->is_active,
                'created_by' => $a->created_by,
                'created_at' => $a->created_at?->format('M j, Y'),
            ])
            ->values();

        $programs = DB::table('programs')
            ->whereIn('code', self::CITE_PROGRAMS)
            ->orderBy('code')
            ->get(['id', 'code'])
            ->map(fn ($p) => ['id' => $p->id, 'code' => $p->code])
            ->values();

        return Inertia::render('Admin/Admins/Index', [
            'admins' => $admins,
            'programs' => $programs,
            'currentId' => $request->user()->id,
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorizeSuperAdmin($request);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('admins', 'email')],
            'role' => ['required', Rule::in(['program_head', 'secretary'])],
            'program_id' => [
                'nullable',
                'required_if:role,program_head',
                'integer',
                Rule::exists('programs', 'id')->whereIn('code', self::CITE_PROGRAMS),
            ],
        ]);

        $password = Str::password(12, symbols: false);

        $admin = Admin::create([
            'name' => $data['name'],
            'email' => $data['email'],
            'password' => $password,
            'role' => $data['role'],
            'program_id' => $data['role'] === 'program_head' ? $data['program_id'] : null,
            'is_active' => true,
            'must_change_password' => true,
            'created_by_admin_id' => $request->user()->id,
        ]);

        if ($this->sendCredentials($admin, $password)) {
            return back()->with('status', "Admin account created. Login details were emailed to {$admin->email}.");
        }

        return back()->with('error', "Admin account created, but the email to {$admin->email} could not be sent. Give them this temporary password directly: {$password}");
    }

    public function updateRole(Request $request, Admin $admin): RedirectResponse
    {
        $this->authorizeSuperAdmin($request);

        abort_if($admin->id === $request->user()->id, 422, 'You cannot change your own role.');
        abort_if($admin->role === 'super_admin', 403, 'A super admin account cannot be changed here.');

        $data = $request->validate([
            'role' => ['required', Rule::in(['program_head', 'secretary'])],
            'program_id' => [
                'nullable',
                'required_if:role,program_head',
                'integer',
                Rule::exists('programs', 'id')->whereIn('code', self::CITE_PROGRAMS),
            ],
        ]);

        $admin->update([
            'role' => $data['role'],
            'program_id' => $data['role'] === 'program_head' ? $data['program_id'] : null,
        ]);

        return back()->with('status', 'Role updated.');
    }

    public function toggle(Request $request, Admin $admin): RedirectResponse
    {
        $this->authorizeSuperAdmin($request);

        abort_if($admin->id === $request->user()->id, 422, 'You cannot deactivate your own account.');
        abort_if($admin->role === 'super_admin', 403, 'A super admin account cannot be deactivated here.');

        $admin->update(['is_active' => ! $admin->is_active]);

        return back()->with('status', $admin->is_active ? 'Admin activated.' : 'Admin deactivated.');
    }

    public function destroy(Request $request, Admin $admin): RedirectResponse
    {
        $this->authorizeSuperAdmin($request);

        abort_if($admin->id === $request->user()->id, 422, 'You cannot delete your own account.');
        abort_if($admin->role === 'super_admin', 403, 'A super admin account cannot be deleted.');

        $name = $admin->name;

        DB::transaction(function () use ($admin) {
            DB::table('admins')->where('created_by_admin_id', $admin->id)->update(['created_by_admin_id' => null]);
            DB::table('password_reset_tokens')->where('email', $admin->email)->delete();

            $admin->delete();
        });

        return back()->with('status', "{$name} was deleted.");
    }

    private function sendCredentials(Admin $admin, string $password): bool
    {
        try {
            Mail::to($admin->email)->send(new AdminCredentialsMail(
                $admin,
                $password,
                self::ROLE_LABELS[$admin->role] ?? $admin->role,
                $admin->programCode(),
            ));

            return true;
        } catch (Throwable $e) {
            report($e);

            return false;
        }
    }

    private function authorizeSuperAdmin(Request $request): void
    {
        abort_unless($request->user()?->role === 'super_admin', 403, 'Only a super admin can manage admins.');
    }
}