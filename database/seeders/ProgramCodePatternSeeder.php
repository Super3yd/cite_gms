<?php

namespace Database\Seeders;

use App\Models\Program;
use Illuminate\Database\Seeder;

class ProgramCodePatternSeeder extends Seeder
{
    // program code => regex pattern
    private const PATTERNS = [
        'BSIT' => '/^C\d{3}$/',
        'BLIS' => '/^(BL\d{2}|C\d{3})$/',

        'BSA' => '/^A\d{3}$/',
        'BSMA' => '/^A\d{3}$/',
        'BSBA FINMGMT' => '/^A\d{3}$/',
        'BSBA MKTGMGT' => '/^A\d{3}$/',
        'BSBAHRM' => '/^A\d{3}$/',
        'BSOA' => '/^A\d{3}$/',

        'ABCOMM' => '/^AB\d{2}$/',

        'BSEFIL' => '/^E\d{3}$/',
        'BSEENG' => '/^E\d{3}$/',
        'BSESOCSCI' => '/^E\d{3}$/',
        'BSEGENSCI' => '/^E\d{3}$/',
        'BSE MATH' => '/^E\d{3}$/',
        'BEED' => '/^E\d{3}$/',
        'BECED' => '/^E\d{3}$/',
        'BPE' => '/^E\d{3}$/',
        'BSNED' => '/^E\d{3}$/',
        'BCAED' => '/^E\d{3}$/',

        'BSHM' => '/^H\d{3}$/',
        'BSMID' => '/^M\d{3}$/',
        'BSN' => '/^N\d{3}$/',
        'BSCRIM' => '/^P\d{3}$/',

        'BSECE' => '/^Q\d{3}$/',
        'BSEE' => '/^Q\d{3}$/',
        'BSCPE' => '/^Q\d{3}$/',
        'BSCE' => '/^Q\d{3}$/',
        'BSARCH' => '/^Q\d{3}$/',

        'BSSW' => '/^SW\d{2}$/',
        'BSTM' => '/^V\d{3}$/',
        'BSPSYCH' => '/^Y\d{3}$/',
        'BSPHARMACY' => '/^Z\d{3}$/',
    ];

    public function run(): void
    {
        foreach (self::PATTERNS as $code => $pattern) {
            $program = Program::where('code', $code)->first();

            if (! $program) {
                $this->command?->warn("Skipped: program code '{$code}' not found in programs table.");
                continue;
            }

            $program->update(['code_pattern' => $pattern]);
        }

        
        Program::where('code', 'BSIT')->update([
            'lecture_rooms' => ['TEC-201', 'TEC-202', 'TEC-401', 'TEC-402', 'TEC-403', 'TEC-404', 'TEC-405', 'TBA'],
            'lab_rooms' => ['RW-305', 'RW-306', 'TEC-301', 'TEC-302', 'TEC-303', 'TEC-304', 'TBA'],
            'lecture_times' => [
                '8:00 AM - 10:00 AM', '10:00 AM - 12:00 PM', '12:00 PM - 2:00 PM',
                '2:00 PM - 4:00 PM', '4:00 PM - 6:00 PM', '6:00 PM - 8:00 PM',
            ],
            'lab_times' => [
                '8:00 AM - 11:00 AM', '11:00 AM - 2:00 PM', '2:00 PM - 5:00 PM', '5:00 PM - 8:00 PM',
            ],
        ]);

        
    }
}