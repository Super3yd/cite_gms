<?php

namespace App\Services;

use App\Models\CurriculumSubject;
use App\Models\Program;
use App\Models\Subject;
use Illuminate\Support\Facades\DB;

class CurriculumSync
{
    public const SEMESTERS = [1 => '1st', 2 => '2nd', 3 => 'mid_year'];

    public function run(bool $apply): array
    {
        $programs = Program::whereIn('code', ['BSIT', 'BLIS'])->pluck('id', 'code');

        $report = ['created' => [], 'updated' => [], 'moved' => [], 'unlinked' => []];
        $keep = [];

        $entries = DB::table('curriculum_entries')
            ->where('offered_by_cite', true)
            ->whereNull('retired_at')
            ->orderBy('program')
            ->orderBy('year_level')
            ->orderBy('semester')
            ->orderBy('sort_order')
            ->get();

        foreach ($entries as $e) {
            $programId = $programs[$e->program] ?? null;

            if (! $programId) {
                continue;
            }

            $semester = self::SEMESTERS[$e->semester] ?? '1st';
            $attributes = $this->subjectAttributes($e);
            $label = "{$e->program} {$e->code} - {$e->title}";
            $subject = Subject::where('code', $e->code)->first();

            if (! $subject) {
                $report['created'][] = $label;

                if ($apply) {
                    $subject = Subject::create(['code' => $e->code] + $attributes);
                }
            } else {
                $diff = $this->diff($subject, $attributes);

                if ($diff !== '') {
                    $classes = DB::table('class_records')->where('subject_id', $subject->id)->count();
                    $report['updated'][] = "{$label} [{$diff}] - {$classes} existing class(es)";

                    if ($apply) {
                        $subject->update($attributes);
                    }
                }
            }

            $keep["{$programId}|{$e->code}"] = true;

            if (! $subject) {
                continue;
            }

            $links = CurriculumSubject::where('program_id', $programId)->where('subject_id', $subject->id)->get();
            $current = $links->first();

            if ($current && ((int) $current->year_level !== (int) $e->year_level || $current->semester !== $semester)) {
                $report['moved'][] = "{$label}: year {$current->year_level} {$current->semester} -> year {$e->year_level} {$semester}";
            }

            if ($apply) {
                $links->slice(1)->each->delete();

                CurriculumSubject::updateOrCreate(
                    ['program_id' => $programId, 'subject_id' => $subject->id],
                    ['year_level' => $e->year_level, 'semester' => $semester]
                );
            }
        }

        $existing = CurriculumSubject::with('subject')->whereIn('program_id', $programs->values())->get();

        foreach ($existing as $link) {
            if (! $link->subject) {
                continue;
            }

            if (isset($keep["{$link->program_id}|{$link->subject->code}"])) {
                continue;
            }

            $programCode = $programs->search($link->program_id);
            $classes = DB::table('class_records')->where('subject_id', $link->subject_id)->count();
            $report['unlinked'][] = "{$programCode} {$link->subject->code} - {$link->subject->title} - {$classes} existing class(es)";

            if ($apply) {
                $link->delete();
            }
        }

        return $report;
    }

    public function syncOne(int $entryId, ?string $oldProgram = null, ?string $oldCode = null): void
    {
        if ($oldProgram !== null && $oldCode !== null) {
            $this->unlink($oldProgram, $oldCode);
        }

        $e = DB::table('curriculum_entries')->where('id', $entryId)->first();

        if (! $e) {
            return;
        }

        $programId = Program::where('code', $e->program)->value('id');

        if (! $programId) {
            return;
        }

        if (! $e->offered_by_cite || $e->retired_at !== null) {
            $this->unlink($e->program, $e->code);

            return;
        }

        $subject = Subject::updateOrCreate(['code' => $e->code], $this->subjectAttributes($e));
        $semester = self::SEMESTERS[$e->semester] ?? '1st';

        $links = CurriculumSubject::where('program_id', $programId)->where('subject_id', $subject->id)->get();
        $links->slice(1)->each->delete();

        CurriculumSubject::updateOrCreate(
            ['program_id' => $programId, 'subject_id' => $subject->id],
            ['year_level' => $e->year_level, 'semester' => $semester]
        );
    }

    public function unlink(string $program, string $code): void
    {
        $programId = Program::where('code', $program)->value('id');
        $subjectId = Subject::where('code', $code)->value('id');

        if ($programId && $subjectId) {
            CurriculumSubject::where('program_id', $programId)->where('subject_id', $subjectId)->delete();
        }
    }

    private function subjectAttributes(object $e): array
    {
        return [
            'title' => $e->title,
            'units' => (int) $e->units,
            'lec_hours' => (int) $e->lec,
            'lab_hours' => (int) $e->lab,
        ];
    }

    private function diff(Subject $subject, array $attributes): string
    {
        $out = [];

        foreach ($attributes as $column => $value) {
            if ((string) $subject->{$column} !== (string) $value) {
                $out[] = "{$column}: \"{$subject->{$column}}\" -> \"{$value}\"";
            }
        }

        return implode('; ', $out);
    }
}