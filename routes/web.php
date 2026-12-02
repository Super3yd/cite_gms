<?php

use App\Http\Controllers\Auth\ForcePasswordController;
use App\Http\Controllers\DashboardController;
use App\Http\Middleware\ForcePasswordChange;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    if (Auth::guard('admin')->check()) {
        return redirect()->route('admin.dashboard');
    }

    return redirect()->route(Auth::guard('web')->check() ? 'dashboard' : 'login');
})->name('home');

Route::middleware('auth')
    ->post('/set-password', [ForcePasswordController::class, 'update'])
    ->name('password.force.update');

Route::middleware(['auth', 'role:instructor', ForcePasswordChange::class])->group(function () {
    Route::get('dashboard', [DashboardController::class, 'index'])->name('dashboard');
});

require __DIR__.'/auth.php';
require __DIR__.'/instructor.php';
require __DIR__.'/profile.php';
require __DIR__.'/admin-auth.php';
require __DIR__.'/admin.php';