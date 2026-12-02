<?php

namespace App\Mail;

use App\Models\Admin;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class AdminCredentialsMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public Admin $admin,
        public string $plainPassword,
        public string $roleLabel,
        public ?string $program = null,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Your CITE Admin Console account');
    }

    public function content(): Content
    {
        return new Content(
            view: 'emails.admin-credentials',
            with: [
                'user' => $this->admin,
                'email' => $this->admin->email,
                'password' => $this->plainPassword,
                'loginUrl' => route('login'),
                'roleLabel' => $this->roleLabel,
                'program' => $this->program,
            ],
        );
    }
}