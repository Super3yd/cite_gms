<?php

namespace App\Imports;

use App\Models\ClassRecord;
use App\Models\Enrollment;
use App\Models\Program;
use App\Models\Student;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Maatwebsite\Excel\Concerns\ToCollection;

class StudentsImport implements ToCollection
{
    protected int $classRecordId;

    protected ?int $classProgramId;

    protected ?int $classYear;

    protected array $programIds;

    public function __construct(int $classRecordId)
    {
        $this->classRecordId = $classRecordId;

        $class = ClassRecord::whereKey($classRecordId)->first(['program_id', 'year']);
        $this->classProgramId = $class?->program_id;
        $this->classYear = $class && is_numeric($class->year) ? (int) $class->year : null;

        $this->programIds = Program::query()
            ->pluck('id', 'code')
            ->mapWithKeys(fn ($id, $code) => [strtoupper($code) => $id])
            ->all();
    }

    public function collection(Collection $rows)
    {
        $columns = null;

        foreach ($rows as $row) {
            $cells = $row->map(fn ($cell) => strtolower(trim((string) $cell)))->values();

            if ($columns === null) {
                if ($cells->contains('full_name')) {
                    $columns = $cells->flip()->all();
                }

                continue;
            }

            $this->importRow($row, $columns);
        }

        if ($columns === null) {
            throw ValidationException::withMessages([
                'csv' => 'Could not find the heading row. Please use the downloaded template (full_name, student_number, gender, year_level).',
            ]);
        }
    }

    private function normalizeGender(string $raw): ?string
    {
        return match (strtolower(trim($raw))) {
            'm', 'male' => 'male',
            'f', 'female' => 'female',
            default => null,
        };
    }

    private function importRow(Collection $row, array $columns): void
    {
        $value = function (string $name) use ($row, $columns) {
            if (! array_key_exists($name, $columns)) {
                return '';
            }

            return trim((string) $row->get($columns[$name]));
        };

        $fullName = $value('full_name');
        $studentNumber = $value('student_number');
        $gender = $this->normalizeGender($value('gender'));

        $course = strtoupper($value('course'));
        $courseProgramId = $course !== '' ? ($this->programIds[$course] ?? null) : null;

        $yearLevelRaw = $value('year_level');
        $yearLevel = preg_match('/\d/', $yearLevelRaw, $m) ? (int) $m[0] : null;
        $yearLevel = ($yearLevel !== null && $yearLevel >= 1 && $yearLevel <= 5) ? $yearLevel : null;
        $yearLevel ??= $this->classYear;

        if ($fullName === '') {
            return;
        }

        DB::transaction(function () use ($fullName, $studentNumber, $gender, $yearLevel, $courseProgramId) {
            $attributes = [
                'full_name' => $fullName,
                'year_level' => $yearLevel,
                'gender' => $gender,
                'program_id' => $courseProgramId ?? $this->classProgramId,
            ];

            $student = $studentNumber !== ''
                ? Student::firstOrCreate(['student_number' => $studentNumber], $attributes)
                : Student::create($attributes);

            $updates = [];
            if ($studentNumber !== '' && $student->full_name !== $fullName) {
                $updates['full_name'] = $fullName;
            }
            if ($yearLevel !== null && $student->year_level !== $yearLevel) {
                $updates['year_level'] = $yearLevel;
            }
            if ($gender !== null && $student->gender !== $gender) {
                $updates['gender'] = $gender;
            }
            if ($courseProgramId !== null && $student->program_id !== $courseProgramId) {
                $updates['program_id'] = $courseProgramId;
            }
            if ($updates) {
                $student->update($updates);
            }

            $resolvedGender = $gender
                ?? $student->gender
                ?? Enrollment::where('student_id', $student->id)->whereNotNull('gender')->value('gender');

            if ($resolvedGender !== null && ! $student->gender) {
                $student->update(['gender' => $resolvedGender]);
            }

            $enrollment = Enrollment::firstOrCreate(
                ['class_record_id' => $this->classRecordId, 'student_id' => $student->id],
                ['gender' => $resolvedGender]
            );

            if ($gender !== null) {
                Enrollment::where('student_id', $student->id)->update(['gender' => $gender]);
            } elseif ($resolvedGender !== null && $enrollment->gender === null) {
                $enrollment->update(['gender' => $resolvedGender]);
            }
        });
    }
}