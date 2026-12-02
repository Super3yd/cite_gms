<?php

namespace App\Http\Middleware;

use App\Models\AcademicTerm;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureViewingActiveTerm
{
    public function handle(Request $request, Closure $next): Response
    {
        $active = AcademicTerm::where('is_active', true)->first();

        if (! $active) {
            return $this->deny('There is no active term. Please contact the admin.');
        }

        $viewing = AcademicTerm::viewing();

        if (! $viewing || $viewing->id !== $active->id) {
            return $this->deny('You can only add classes while the active term is selected.');
        }

        return $next($request);
    }

    private function deny(string $message): Response
    {
        return redirect()
            ->route('instructor.classes.index')
            ->with('error', $message)
            ->withErrors(['term' => $message]);
    }
}