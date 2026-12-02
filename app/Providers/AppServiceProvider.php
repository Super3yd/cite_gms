<?php

namespace App\Providers;

use App\Models\Admin;
use Illuminate\Auth\Notifications\ResetPassword;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
    }

    public function boot(): void
    {
        ResetPassword::toMailUsing(function ($notifiable, string $token) {
            $isAdmin = $notifiable instanceof Admin;

            $routeName = $isAdmin ? 'admin.password.reset' : 'password.reset';
            $broker = $isAdmin ? 'admins' : 'users';
            $accountLabel = $isAdmin ? 'CITE GMS Admin' : 'CITE GMS';

            $url = rtrim(config('app.url'), '/') . route($routeName, [
                'token' => $token,
                'email' => $notifiable->getEmailForPasswordReset(),
            ], false);

            return (new MailMessage)
                ->subject('Reset your ' . $accountLabel . ' password')
                ->view(
                    ['emails.reset-password', 'emails.reset-password-text'],
                    [
                        'url' => $url,
                        'minutes' => config("auth.passwords.{$broker}.expire", 60),
                        'name' => $notifiable->name ?? null,
                        'accountLabel' => $accountLabel,
                    ]
                );
        });
    }
}