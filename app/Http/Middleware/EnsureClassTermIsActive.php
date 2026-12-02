<?php

namespace App\Http\Middleware;

use App\Models\ClassRecord;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureClassTermIsActive
{
    public function handle(Request $request, Closure $next): Response
    {
        $param = $request->route('classRecord');

        $classRecord = $param instanceof ClassRecord
            ? $param
            : ($param ? ClassRecord::find($param) : null);

        if ($classRecord) {
            $classRecord->loadMissing('academicTerm');

            if (! $classRecord->academicTerm?->is_active) {
                return back()->withErrors([
                    'term' => 'This class belongs to a term that is no longer active, so it is locked.',
                ]);
            }
        }

        return $next($request);
    }
}