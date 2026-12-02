<?php

namespace Database\Seeders;

use App\Models\CurriculumSubject;
use App\Models\Program;
use App\Models\Subject;
use Illuminate\Database\Seeder;

class CurriculumSubjectSeeder extends Seeder
{
    protected array $bsitMap = [
        'IT01' => [1, '1st'], 'IT02' => [1, '1st'],
        'IT07' => [2, '1st'], 'IT08' => [2, '1st'], 'IT09' => [2, '1st'], 'IT10' => [2, '1st'], 'IT11' => [2, '1st'],
        'IT16' => [3, '1st'], 'IT17' => [3, '1st'], 'IT18' => [3, '1st'], 'IT19' => [3, '1st'], 'IT20' => [3, '1st'], 'IT-ELEC01' => [3, '1st'],
        'IT26' => [4, '1st'], 'IT27' => [4, '1st'], 'IT-ELEC04' => [4, '1st'],
        'ORATA1' => [1, '1st'], 'ORATA2' => [2, '1st'], 'ORATA3' => [3, '1st'], 'ORATA4' => [4, '1st'],
        'IT03' => [1, '2nd'], 'IT04' => [1, '2nd'], 'IT05' => [1, '2nd'], 'IT06' => [1, '2nd'],
        'IT12' => [2, '2nd'], 'IT13' => [2, '2nd'], 'IT14' => [2, '2nd'], 'IT15' => [2, '2nd'],
        'IT21' => [3, '2nd'], 'IT22' => [3, '2nd'], 'IT23' => [3, '2nd'], 'IT24' => [3, '2nd'], 'IT-ELEC02' => [3, '2nd'], 'IT-ELEC03' => [3, '2nd'],
        'IT28' => [4, '2nd'],
        'IT25' => [3, 'mid_year'],
    ];

    public function run(): void
    {
        $bsit = Program::where('code', 'BSIT')->firstOrFail();

        foreach ($this->bsitMap as $code => [$yearLevel, $semester]) {
            $subject = Subject::where('code', $code)->first();

            if (! $subject) {
                continue;
            }

            CurriculumSubject::updateOrCreate([
                'program_id' => $bsit->id,
                'subject_id' => $subject->id,
                'year_level' => $yearLevel,
                'semester' => $semester,
            ]);
        }
    }
}