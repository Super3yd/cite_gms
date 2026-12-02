<?php

namespace App\Http\Middleware;

use App\Models\AcademicTerm;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    protected $rootView = 'app';

    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        $isAdminArea = $request->is('admin', 'admin/*');
        $guard = $isAdminArea ? 'admin' : 'web';

        return [
            ...parent::share($request),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => fn () => $request->user($guard),
            ],
            'mustChangePassword' => fn () => (bool) $request->user($guard)?->must_change_password,
            'isAlsoAdmin' => fn () => ! $isAdminArea && $request->user('admin') !== null,
            'activeTerm' => fn () => ! $isAdminArea && $request->user('web')
                ? AcademicTerm::with('academicYear')
                    ->where('is_active', true)
                    ->first()
                    ?->toOption()
                : null,
            'viewingTerm' => fn () => ! $isAdminArea && $request->user('web')
                ? AcademicTerm::viewing()?->toOption()
                : null,
            'terms' => fn () => ! $isAdminArea && $request->user('web')
                ? AcademicTerm::with('academicYear')
                    ->get()
                    ->sortByDesc(fn (AcademicTerm $t) => $t->academicYear->year_start)
                    ->map(fn (AcademicTerm $t) => $t->toOption())
                    ->values()
                : [],
        ];
    }
}