<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class SignatoryOptionController extends Controller
{
    public const ROLES = [
        'college_dean' => 'College Dean',
        'program_head_bsit' => 'Program Head, BSIT',
        'program_head_blis' => 'Program Head, BLIS',
        'university_registrar' => 'University Registrar',
        'vp_academic_affairs' => 'VP for Academic Affairs',
    ];

    public function store(Request $request)
    {
        $data = $request->validate([
            'role' => ['required', Rule::in(array_keys(self::ROLES))],
            'name' => ['required', 'string', 'max:255'],
        ]);

        $name = trim($data['name']);

        $exists = DB::table('signatory_options')
            ->where('role', $data['role'])
            ->where('name', $name)
            ->exists();

        if ($exists) {
            return back()->withErrors(['name' => 'This name is already in the list.']);
        }

        DB::table('signatory_options')->insert([
            'role' => $data['role'],
            'name' => $name,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('success', 'Name added.');
    }

    public function destroy(int $id)
    {
        DB::table('signatory_options')->where('id', $id)->delete();

        return back()->with('success', 'Name removed.');
    }
}