<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class InstructorPortalController extends Controller
{
    public function switch(Request $request): Response
    {
        $admin = $request->user('admin');

        $instructor = User::where('email', $admin->email)->first();

        if (! $instructor) {
            $parts = preg_split('/\s+/', trim($admin->name));
            $lastName = count($parts) > 1 ? array_pop($parts) : $admin->name;
            $givenName = count($parts) ? implode(' ', $parts) : null;

            $id = DB::table('instructors')->insertGetId([
                'name' => $admin->name,
                'email' => $admin->email,
                'password' => $admin->password,
                'role' => 'instructor',
                'given_name' => $givenName,
                'last_name' => $lastName,
                'program' => $admin->programCode(),
                'is_active' => 1,
                'must_change_password' => 0,
                'created_by_admin_id' => $admin->id,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            $instructor = User::findOrFail($id);
        }

        if (! $instructor->is_active) {
            $instructor->forceFill(['is_active' => true])->save();
        }

        Auth::guard('web')->login($instructor);

        return Inertia::location(route('dashboard'));
    }
}