<?php

namespace App\Http\Controllers\Instructor;

use App\Http\Controllers\Controller;
use App\Models\AcademicTerm;
use App\Models\ClassRecord;
use App\Models\GradingComponent;
use App\Models\GradeItem;
use App\Services\TermEditGuard;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class GradingComponentController extends Controller
{
    private const PERIODS = ['prelim', 'midterm', 'finals'];

    private const TYPES = [
        'quiz', 'assignment', 'attendance', 'exam',
        'class_participation', 'graded_recitation', 'activity', 'project',
    ];

    private const DISPLAY_ORDER = [
        'quiz',
        'attendance',
        'class_participation',
        'graded_recitation',
        'assignment',
        'activity',
        'project',
        'exam',
    ];

    private const AUTO_SEED_TYPES = [
        'quiz', 'assignment', 'attendance',
        'class_participation', 'graded_recitation', 'activity', 'project',
        'exam',
    ];

    private const TRANSMUTATION_TYPES = ['quiz', 'exam'];

    private const DIRECT_GRADE_TYPES = [
        'assignment', 'activity', 'project', 'class_participation', 'graded_recitation',
    ];

    private const SINGLE_ITEM_TYPES = ['class_participation', 'graded_recitation', 'exam'];

    /**
     * A class is locked when its term is not the active one.
     */
    private function termLocked(ClassRecord $classRecord): bool
    {
        return ! app(TermEditGuard::class)->termIsActive($classRecord);
    }

    private function lockedResponse()
    {
        return back()->withErrors(['term' => 'This term is not active. Grades are view only.']);
    }

    private function sortComponents(Collection $components): Collection
    {
        return $components
            ->sortBy(function ($c) {
                $pos = array_search($c->type, self::DISPLAY_ORDER, true);

                return $pos === false ? PHP_INT_MAX : $pos;
            })
            ->values();
    }

    public function edit(ClassRecord $classRecord, string $period): Response
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);
        abort_unless(in_array($period, self::PERIODS), 404);

        $this->ensureComponentsSeeded($classRecord, $period);

        $components = $this->sortComponents(
            GradingComponent::with('items')
                ->where('class_record_id', $classRecord->id)
                ->where('period', $period)
                ->get()
        )->map(fn ($c) => [
            'id' => $c->id,
            'type' => $c->type,
            'weightPercent' => (float) $c->weight_percent,
            'enabled' => (bool) $c->enabled,
            'items' => $c->items->map(fn ($i) => [
                'id' => $i->id,
                'name' => $i->name,
                'maxScore' => $i->max_score,
                'passingPercent' => $i->passing_percent,
                'zeroEquivalent' => $i->zero_equivalent,
            ])->values(),
        ])->values();

        $terms = AcademicTerm::with('academicYear')->orderByDesc('id')->get()->map(fn ($t) => [
            'id' => $t->id,
            'semester' => $t->semester,
            'school_year' => "{$t->academicYear->year_start}-{$t->academicYear->year_end}",
            'is_active' => $t->is_active,
        ]);

        return Inertia::render('Instructor/Classes/GradingSettings', [
            'classRecord' => [
                'id' => $classRecord->id,
                'subject' => $classRecord->subject->title,
            ],
            'period' => $period,
            'components' => $components,
            'terms' => $terms,
            'selectedTermId' => $classRecord->academic_term_id,
            'inheritedFrom' => $this->inheritedFromName($classRecord, $period),
        ]);
    }

    /**
     * Name of the OTHER class this class's weights were copied from for the
     * given period, or null when they were set on this class (or copied from
     * another period of this same class, where a "copied from" notice would
     * only be confusing). Pass the result to the page that renders
     * WeightConfigPanel as `inheritedFrom`.
     */
    public function inheritedFromName(ClassRecord $classRecord, string $period): ?string
    {
        $sourceId = GradingComponent::where('class_record_id', $classRecord->id)
            ->where('period', $period)
            ->whereNotNull('inherited_from_class_record_id')
            ->value('inherited_from_class_record_id');

        if (! $sourceId || (int) $sourceId === (int) $classRecord->id) {
            return null;
        }

        return ClassRecord::with('subject')->find($sourceId)?->subject?->title;
    }

    public function ensureComponentsSeeded(ClassRecord $classRecord, string $period): void
    {
        foreach (self::TYPES as $type) {
            $component = GradingComponent::firstOrCreate(
                ['class_record_id' => $classRecord->id, 'period' => $period, 'type' => $type],
                ['weight_percent' => 0, 'enabled' => false]
            );

            if (in_array($type, self::AUTO_SEED_TYPES, true) && $component->items()->count() === 0) {
                $this->seedDefaultItems($component);
            }
        }
    }

    public function updateWeights(Request $request, ClassRecord $classRecord, string $period)
    {
        abort_unless($classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($classRecord)) {
            return $this->lockedResponse();
        }

        $data = $request->validate([
            'weights' => ['required', 'array'],
            'weights.*.type' => ['required', 'in:' . implode(',', self::TYPES)],
            'weights.*.weight_percent' => ['required', 'numeric', 'min:0', 'max:100'],
            'weights.*.enabled' => ['required', 'boolean'],
            'apply_to_other_classes' => ['sometimes', 'boolean'],
        ]);

        $total = collect($data['weights'])
            ->where('enabled', true)
            ->sum('weight_percent');

        if (abs(round((float) $total, 2) - 100.0) > 0.01) {
            return back()->withErrors([
                'weights' => "Enabled component weights must total 100%. Currently: {$total}%.",
            ]);
        }

        $applyToOthers = (bool) ($data['apply_to_other_classes'] ?? false);
        $result = ['classes' => 0, 'periods' => 0];

        DB::transaction(function () use ($data, $classRecord, $period, $applyToOthers, &$result) {
            // This class + period now hold weights set by hand, so they are no longer "inherited".
            foreach ($data['weights'] as $w) {
                GradingComponent::updateOrCreate(
                    ['class_record_id' => $classRecord->id, 'period' => $period, 'type' => $w['type']],
                    [
                        'weight_percent' => $w['weight_percent'],
                        'enabled' => $w['enabled'],
                        'inherited_from_class_record_id' => null,
                    ]
                );
            }

            if ($applyToOthers) {
                $result = $this->copyWeights($classRecord, $period, $data['weights']);
            }
        });

        $message = 'Grading weights updated.';

        if ($applyToOthers) {
            $parts = [];

            if ($result['classes'] > 0) {
                $parts[] = "{$result['classes']} other " . ($result['classes'] === 1 ? 'class' : 'classes');
            }

            if ($result['periods'] > 0) {
                $parts[] = "{$result['periods']} other " . ($result['periods'] === 1 ? 'period' : 'periods') . ' of this class';
            }

            $message .= $parts
                ? ' Also applied to ' . implode(' and ', $parts) . '.'
                : ' Nothing else needed updating.';
        }

        return back()->with('success', $message);
    }

    /**
     * Use the saved weights as the starting point everywhere they are still
     * unset, across the whole term:
     *   - this instructor's other classes in the same term (all three periods)
     *   - the other two periods of the class just saved
     *
     * A class + period is only filled when its weights are still untouched
     * (all 0%) or were themselves copied earlier. Anything set by hand is
     * left alone, so every period can still be edited on its own afterwards
     * (for example no Project in Prelim, but Project in Midterm).
     *
     * @return array{classes:int, periods:int}
     *   classes = other classes that received weights
     *   periods = other periods of the saved class that received weights
     */
    private function copyWeights(ClassRecord $source, string $period, array $weights): array
    {
        $targets = ClassRecord::where('instructor_id', Auth::id())
            ->where('academic_term_id', $source->academic_term_id)
            ->get();

        $classesChanged = [];
        $ownPeriodsChanged = 0;

        foreach ($targets as $target) {
            $isSource = $target->id === $source->id;

            foreach (self::PERIODS as $p) {
                if ($isSource && $p === $period) {
                    continue;
                }

                if (! $this->isUnconfigured($target->id, $p)) {
                    continue;
                }

                foreach ($weights as $w) {
                    GradingComponent::updateOrCreate(
                        ['class_record_id' => $target->id, 'period' => $p, 'type' => $w['type']],
                        [
                            'weight_percent' => $w['weight_percent'],
                            'enabled' => $w['enabled'],
                            'inherited_from_class_record_id' => $source->id,
                        ]
                    );
                }

                if ($isSource) {
                    $ownPeriodsChanged++;
                } else {
                    $classesChanged[$target->id] = true;
                }
            }
        }

        return ['classes' => count($classesChanged), 'periods' => $ownPeriodsChanged];
    }

    private function isUnconfigured(int $classRecordId, string $period): bool
    {
        return GradingComponent::where('class_record_id', $classRecordId)
            ->where('period', $period)
            ->get()
            ->every(fn ($c) => (float) $c->weight_percent === 0.0 || $c->inherited_from_class_record_id !== null);
    }

    public function addItem(Request $request, GradingComponent $component)
    {
        abort_unless($component->classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($component->classRecord)) {
            return $this->lockedResponse();
        }

        if ($component->type === 'exam' && $component->items()->exists()) {
            return back()->withErrors([
                'name' => 'Only one Exam item is allowed per term. Edit the existing one instead.',
            ]);
        }

        $usesTransmutation = in_array($component->type, self::TRANSMUTATION_TYPES, true);
        $isDirectGrade = in_array($component->type, self::DIRECT_GRADE_TYPES, true);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'max_score' => [
                $isDirectGrade ? 'prohibited' : ($usesTransmutation ? 'required' : 'nullable'),
                'integer', 'min:1',
            ],
            'passing_percent' => [$usesTransmutation ? 'required' : 'nullable', 'numeric', 'min:0', 'max:100'],
            'zero_equivalent' => [$usesTransmutation ? 'required' : 'nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        GradeItem::create([
            'grading_component_id' => $component->id,
            'name' => $data['name'],
            'max_score' => $isDirectGrade ? null : ($data['max_score'] ?? null),
            'passing_percent' => $usesTransmutation ? $data['passing_percent'] : null,
            'zero_equivalent' => $usesTransmutation ? $data['zero_equivalent'] : null,
        ]);

        return back()->with('success', 'Item added.');
    }

    public function updateItem(Request $request, GradeItem $item)
    {
        abort_unless($item->gradingComponent->classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($item->gradingComponent->classRecord)) {
            return $this->lockedResponse();
        }

        $usesTransmutation = in_array($item->gradingComponent->type, self::TRANSMUTATION_TYPES, true);
        $isDirectGrade = in_array($item->gradingComponent->type, self::DIRECT_GRADE_TYPES, true);

        $data = $request->validate([
            'name' => ['required', 'string', 'max:100'],
            'max_score' => [
                $isDirectGrade ? 'prohibited' : ($usesTransmutation ? 'required' : 'nullable'),
                'integer', 'min:1',
            ],
            'passing_percent' => [$usesTransmutation ? 'required' : 'nullable', 'numeric', 'min:0', 'max:100'],
            'zero_equivalent' => [$usesTransmutation ? 'required' : 'nullable', 'numeric', 'min:0', 'max:100'],
        ]);

        $item->update([
            'name' => $data['name'],
            'max_score' => $isDirectGrade ? null : ($data['max_score'] ?? null),
            'passing_percent' => $usesTransmutation ? $data['passing_percent'] : null,
            'zero_equivalent' => $usesTransmutation ? $data['zero_equivalent'] : null,
        ]);

        return back()->with('success', 'Item updated.');
    }

    public function removeItem(GradeItem $item)
    {
        abort_unless($item->gradingComponent->classRecord->instructor_id === Auth::id(), 403);

        if ($this->termLocked($item->gradingComponent->classRecord)) {
            return $this->lockedResponse();
        }

        $item->delete();

        return back()->with('success', 'Item removed.');
    }

    private function seedDefaultItems(GradingComponent $component): void
    {
        if ($component->type === 'attendance') {
            for ($i = 0; $i < 10; $i++) {
                GradeItem::create([
                    'grading_component_id' => $component->id,
                    'name' => '',
                    'max_score' => null,
                    'passing_percent' => null,
                    'zero_equivalent' => null,
                ]);
            }
            return;
        }

        $namePrefix = match ($component->type) {
            'quiz' => 'Quiz',
            'activity' => 'Activity',
            'project' => 'Project',
            'assignment' => 'Assignment',
            'class_participation' => 'Class Participation',
            'graded_recitation' => 'Graded Recitation',
            'exam' => 'Exam',
            default => 'Item',
        };

        $maxScore = match ($component->type) {
            'quiz' => 10,
            'exam' => 50,
            default => null,
        };

        $usesTransmutation = in_array($component->type, self::TRANSMUTATION_TYPES, true);

        $count = in_array($component->type, self::SINGLE_ITEM_TYPES, true) ? 1 : 5;

        for ($i = 1; $i <= $count; $i++) {
            GradeItem::create([
                'grading_component_id' => $component->id,
                'name' => $count === 1 ? $namePrefix : "{$namePrefix} {$i}",
                'max_score' => $maxScore,
                'passing_percent' => $usesTransmutation ? 60 : null,
                'zero_equivalent' => $usesTransmutation ? 50 : null,
            ]);
        }
    }
}