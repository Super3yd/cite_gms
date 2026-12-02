<?php

use App\Http\Controllers\Instructor\AccountSetupController;
use App\Http\Controllers\Instructor\ProfileController;
use App\Http\Middleware\ForcePasswordChange;
use Illuminate\Support\Facades\Route;

Route::middleware('auth')->group(function () {
    Route::get('account/setup', [AccountSetupController::class, 'show'])->name('account.setup');
    Route::put('account/setup', [AccountSetupController::class, 'update'])->name('account.setup.update');
});

Route::middleware(['auth', 'role:instructor', ForcePasswordChange::class])->group(function () {
    Route::get('profile', [ProfileController::class, 'show'])->name('profile.show');
    Route::post('profile/avatar', [ProfileController::class, 'updateAvatar'])->name('profile.avatar');
    Route::delete('profile/avatar', [ProfileController::class, 'removeAvatar'])->name('profile.avatar.remove');
    Route::put('profile/recovery-email', [ProfileController::class, 'updateRecoveryEmail'])->name('profile.recovery-email');
    Route::put('profile/password', [ProfileController::class, 'updatePassword'])->name('profile.password');
});