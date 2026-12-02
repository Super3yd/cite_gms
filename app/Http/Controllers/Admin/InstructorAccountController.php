<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class InstructorAccountController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $creator = $request->user('admin');

        abort_unless($creator && in_array($creator->role, ['admin', 'super_admin'], true), 403);

        $data = $request->validate([
            'given_name' => ['required', 'string', 'max:255'],
            'middle_name' => ['nullable', 'string', 'max:255'],
            'last_name' => ['required', 'string', 'max:255'],
            'extension_name' => ['nullable', 'string', 'max:50'],
            'email' => ['required', 'email', 'max:255', Rule::unique('instructors', 'email')],
            'faculty_id' => ['nullable', 'string', 'max:255'],
            'birthdate' => ['nullable', 'date'],
            'address' => ['nullable', 'string', 'max:500'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $fullName = trim(implode(' ', array_filter([
            $data['given_name'],
            $data['middle_name'] ?? null,
            $data['last_name'],
            $data['extension_name'] ?? null,
        ])));

        DB::table('instructors')->insert([
            ...$data,
            'name' => $fullName,
            'password' => Hash::make($data['password']),
            'role' => 'instructor', 
            'must_change_password' => true,
            'email_verified_at' => now(),
            'created_by_admin_id' => $creator->id,
            'created_at' => now(),
            'updated_at' => now(),
        ]);

        return back()->with('status', 'Instructor account created.');
    }
}