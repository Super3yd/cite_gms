<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Inertia\Response;

class ProfileController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('profile', [
            'profile' => [
                'name' => $user->name,
                'facultyId' => $user->faculty_id,
                'faculty_id' => $user->faculty_id,
                'email' => $user->email,
                'recoveryEmail' => $user->recovery_email,
                'recovery_email' => $user->recovery_email,
                'avatar_path' => $user->avatar_path,
            ],
        ]);
    }

    public function updateAvatar(Request $request): RedirectResponse
    {
        $request->validate([
            'avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:2048'],
        ]);

        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
        }

        $user->avatar_path = $request->file('avatar')->store('avatars', 'public');
        $user->save();

        return back()->with('success', 'Profile picture updated.');
    }

    public function removeAvatar(Request $request): RedirectResponse
    {
        $user = $request->user();

        if ($user->avatar_path) {
            Storage::disk('public')->delete($user->avatar_path);
            $user->avatar_path = null;
            $user->save();
        }

        return back()->with('success', 'Profile picture removed.');
    }

    public function updateRecoveryEmail(Request $request): RedirectResponse
    {
        $user = $request->user();

        $data = $request->validate([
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

        $user->recovery_email = $data['recovery_email'];
        $user->save();

        return back()->with('success', 'Recovery email updated.');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'current_password'],
            'password' => ['required', 'confirmed', 'different:current_password', Password::defaults()],
        ]);

        $user = $request->user();
        $user->password = Hash::make($data['password']);
        $user->save();

        return back()->with('success', 'Password updated.');
    }
}