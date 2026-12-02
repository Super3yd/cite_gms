<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class SettingsController extends Controller
{
    private const SIGNATORY_ROLES = [
        'college_dean' => 'College Dean',
        'program_head_bsit' => 'Program Head, BSIT',
        'program_head_blis' => 'Program Head, BLIS',
        'university_registrar' => 'University Registrar',
        'vp_academic_affairs' => 'VP for Academic Affairs',
    ];

    public function edit()
    {
        $row = DB::table('settings')->first();

        $rows = DB::table('signatory_options')->orderBy('name')->get(['id', 'role', 'name']);

        $groups = [];
        foreach (self::SIGNATORY_ROLES as $role => $label) {
            $groups[] = [
                'role' => $role,
                'label' => $label,
                'names' => $rows->where('role', $role)->values()->map(fn ($r) => [
                    'id' => $r->id,
                    'name' => $r->name,
                ]),
            ];
        }

        return Inertia::render('Admin/Settings/Edit', [
            'settings' => [
                'passing_grade' => $row->passing_grade ?? 75,
            ],
            'signatoryGroups' => $groups,
        ]);
    }

    public function update(Request $request)
    {
        $data = $request->validate([
            'passing_grade' => ['required', 'integer', 'between:50,100'],
        ]);

        $existing = DB::table('settings')->first();
        $payload = $data + ['updated_at' => now()];

        if ($existing) {
            DB::table('settings')->where('id', $existing->id)->update($payload);
        } else {
            DB::table('settings')->insert($payload + ['created_at' => now()]);
        }

        return back()->with('success', 'CITE settings saved.');
    }
}