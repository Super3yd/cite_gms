<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class AccountSetupController extends Controller
{
    public function show(Request $request): Response|RedirectResponse
    {
        $user = $request->user();

        if (! $user->must_change_password) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('auth/set-password', [
            'name' => $user->name,
            'email' => $user->email,
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();

        if (! $user->must_change_password) {
            return redirect()->route('dashboard');
        }

        $data = $request->validate([
            'password' => [
                'required',
                'confirmed',
                Password::defaults(),
                function (string $attribute, mixed $value, \Closure $fail) use ($user) {
                    if (Hash::check($value, $user->password)) {
                        $fail('Choose a password different from the one you were given.');
                    }
                },
            ],
            'recovery_email' => [
                'required',
                'email:rfc',
                'max:255',
                function (string $attribute, mixed $value, \Closure $fail) use ($user) {
                    if (strcasecmp($value, $user->email) === 0) {
                        $fail('Your recovery email must be different from your login email.');
                    }
                },
            ],
        ]);

        $user->password = Hash::make($data['password']);
        $user->recovery_email = $data['recovery_email'];
        $user->must_change_password = false;
        $user->save();

        return redirect()->route('dashboard')->with('success', 'Your account is ready.');
    }
}