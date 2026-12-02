<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        $user = $request->user();

        if (! $user || ! in_array($user->role, $roles, true)) {
            $names = implode(' or ', array_map(fn ($role) => str_replace('_', ' ', $role), $roles));

            abort(403, "This area is restricted to {$names} accounts.");
        }

        return $next($request);
    }
}