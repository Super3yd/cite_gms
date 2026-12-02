<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class TermViewController extends Controller
{
    public function update(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'term_id' => ['required', 'integer', 'exists:academic_terms,id'],
        ]);

        $request->session()->put('viewing_term_id', $data['term_id']);

        return back();
    }

    public function reset(Request $request): RedirectResponse
    {
        $request->session()->forget('viewing_term_id');

        return back();
    }
}