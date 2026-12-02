<?php

namespace Database\Seeders;

use App\Models\Program;
use Illuminate\Database\Seeder;

class ProgramSeeder extends Seeder
{
    // code => [name, department, code_pattern]
    private const PROGRAMS = [
        'BSIT' => ['Bachelor of Science in Information Technology', 'CITE', '/^C\d{3}$/', true],
        'BLIS' => ['Bachelor of Library and Information Science', 'CITE', '/^BL\d{2}$/'],

        'BSA' => ['Bachelor of Science in Accountancy', 'CBMA', '/^A\d{3}$/'],
        'BSMA' => ['Bachelor of Science in Management Accounting', 'CBMA', '/^A\d{3}$/'],
        'BSBA FINMGMT' => ['Bachelor of Science in Business Administration major in Financial Management', 'CBMA', '/^A\d{3}$/'],
        'BSBA MKTGMGT' => ['Bachelor of Science in Business Administration major in Marketing Management', 'CBMA', '/^A\d{3}$/'],
        'BSBAHRM' => ['Bachelor of Science in Business Administration major in Human Resource Management', 'CBMA', '/^A\d{3}$/'],
        'BSOA' => ['Bachelor of Science in Office Administration', 'CBMA', '/^A\d{3}$/'],

        'ABCOMM' => ['Bachelor of Arts in Communication', 'CAS', '/^AB\d{2}$/'],

        'BSEFIL' => ['Bachelor of Secondary Education major in Filipino', 'CTE', '/^E\d{3}$/'],
        'BSEENG' => ['Bachelor of Secondary Education major in English', 'CTE', '/^E\d{3}$/'],
        'BSESOCSCI' => ['Bachelor of Secondary Education major in Social Studies', 'CTE', '/^E\d{3}$/'],
        'BSEGENSCI' => ['Bachelor of Secondary Education major in General Science', 'CTE', '/^E\d{3}$/'],
        'BSE MATH' => ['Bachelor of Secondary Education major in Mathematics', 'CTE', '/^E\d{3}$/'],
        'BEED' => ['Bachelor of Elementary Education', 'CTE', '/^E\d{3}$/'],
        'BECED' => ['Bachelor of Early Childhood Education', 'CTE', '/^E\d{3}$/'],
        'BPE' => ['Bachelor of Physical Education', 'CTE', '/^E\d{3}$/'],
        'BSNED' => ['Bachelor of Special Needs Education', 'CTE', '/^E\d{3}$/'],
        'BCAED' => ['Bachelor of Culture and Arts Education', 'CTE', '/^E\d{3}$/'],

        'BSHM' => ['Bachelor of Science in Hospitality Management', 'CHTM', '/^H\d{3}$/'],
        'BSTM' => ['Bachelor of Science in Tourism Management', 'CHTM', '/^V\d{3}$/'],

        'BSN' => ['Bachelor of Science in Nursing', 'CHS', '/^N\d{3}$/'],
        'BSMID' => ['Bachelor of Science in Midwifery', 'CHS', '/^M\d{3}$/'],

        'BSCRIM' => ['Bachelor of Science in Criminology', 'CCJE', '/^P\d{3}$/'],

        'BSECE' => ['Bachelor of Science in Electronics Engineering', 'CEA', '/^Q\d{3}$/'],
        'BSEE' => ['Bachelor of Science in Electrical Engineering', 'CEA', '/^Q\d{3}$/'],
        'BSCPE' => ['Bachelor of Science in Computer Engineering', 'CEA', '/^Q\d{3}$/'],
        'BSCE' => ['Bachelor of Science in Civil Engineering', 'CEA', '/^Q\d{3}$/'],
        'BSARCH' => ['Bachelor of Science in Architecture', 'CEA', '/^Q\d{3}$/'],

        'BSPSYCH' => ['Bachelor of Science in Psychology', 'CHUMS', '/^Y\d{3}$/'],
        'BSSW' => ['Bachelor of Science in Social Work', 'CHUMS', '/^SW\d{2}$/'],

        'BSPHARMACY' => ['Bachelor of Science in Pharmacy', 'COP', '/^Z\d{3}$/'],
    ];

    public function run(): void
    {
        foreach (self::PROGRAMS as $code => [$name, $department, $pattern]) {
            // updateOrCreate (not firstOrCreate) so re-running this seeder
            // repairs bad/NULL data on existing rows instead of skipping them.
            $program = Program::updateOrCreate(
                ['code' => $code],
                [
                    'name' => $name,
                    'department' => $department,
                    'code_pattern' => $pattern,
                ]
            );

            if ($program->wasRecentlyCreated) {
                $this->command?->info("Created: {$code} — {$name}");
            } else {
                $this->command?->warn("Updated: {$code}");
            }
        }
    }
}