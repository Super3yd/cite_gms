<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\ClassRecord;
use App\Models\GradeItem;
use App\Models\GradingComponent;
use App\Services\TermEditGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class GradingItemController extends Controller
{
    private const TRANSMUTATION_TYPES = ['quiz', 'exam'];

    private const DIRECT_GRADE_TYPES = [
        'assignment', 'activity', 'project', 'class_participation', 'graded_recitation',
    ];

    public function __construct(private TermEditGuard $termGuard) {}

    private function rules(string $type): array
    {
        $usesTransmutation = in_array($type, self::TRANSMUTATION_TYPES, true);

        return [
            'name' => ['required', 'string', 'max:100'],
            // Quiz/Exam need a max score for the grade math. Other types ignore it.
            'max_score' => $usesTransmutation
                ? ['required', 'integer', 'min:1']
                : ['nullable', 'integer', 'min:1'],
            'passing_percent' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'zero_equivalent' => ['nullable', 'numeric', 'min:0', 'max:100'],
        ];
    }

    private function payload(string $type, array $data, ?GradeItem $existing = null): array
    {
        $usesTransmutation = in_array($type, self::TRANSMUTATION_TYPES, true);
        $isDirectGrade = in_array($type, self::DIRECT_GRADE_TYPES, true);

        return [
            'name' => $data['name'],
            'max_score' => $isDirectGrade ? null : ($data['max_score'] ?? null),
            'passing_percent' => $usesTransmutation
                ? ($data['passing_percent'] ?? $existing?->passing_percent ?? 60)
                : null,
            'zero_equivalent' => $usesTransmutation
                ? ($data['zero_equivalent'] ?? $existing?->zero_equivalent ?? 50)
                : null,
        ];
    }

    private function termLocked(ClassRecord $classRecord): bool
    {
        return ! $this->termGuard->termIsActive($classRecord);
    }

    private function lockedResponse()
    {
        return back()->withErrors(['term' => 'This term is not active. Grades are view only.']);
    }

    public function store(Request $request, GradingComponent $component)
    {
        abort_unless($component->classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($component->classRecord)) {
            return $this->lockedResponse();
        }

        if ($component->type === 'exam' && $component->items()->count() >= 1) {
            abort(422, 'Only one Exam item is allowed per term.');
        }

        $data = $request->validate($this->rules($component->type));

        $component->items()->create($this->payload($component->type, $data));

        return back();
    }

    public function update(Request $request, GradeItem $gradingItem)
    {
        abort_unless($gradingItem->component->classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($gradingItem->component->classRecord)) {
            return $this->lockedResponse();
        }

        $type = $gradingItem->component->type;
        $data = $request->validate($this->rules($type));

        $gradingItem->update($this->payload($type, $data, $gradingItem));

        return back();
    }

    public function destroy(GradeItem $gradingItem)
    {
        abort_unless($gradingItem->component->classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($gradingItem->component->classRecord)) {
            return $this->lockedResponse();
        }

        $gradingItem->delete();

        return back();
    }
}