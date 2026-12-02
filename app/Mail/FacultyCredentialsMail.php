<?php

namespace App\Mail;

use App\Models\User;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class FacultyCredentialsMail extends Mailable
{
    use SerializesModels;

    public function __construct(
        public User $user,
        public string $password,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your CITE Grade Management System account');
    }

    public function content(): Content
    {
        $baseUrl = (string) (config('services.instructor_app.url') ?: config('app.url'));

        return new Content(
            view: 'emails.faculty-credentials',
            with: [
                'name' => $this->user->name,
                'email' => $this->user->email,
                'password' => $this->password,
                'loginUrl' => rtrim($baseUrl, '/') . '/login',
            ],
        );
    }
}