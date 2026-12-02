<?php

namespace Database\Seeders;

use App\Models\AcademicTerm;
use App\Models\AcademicYear;
use Illuminate\Database\Seeder;

class AcademicYearSeeder extends Seeder
{
    public function run(): void
    {
        $year = AcademicYear::updateOrCreate(
            ['year_start' => 2026, 'year_end' => 2027]
        );

        $terms = [
            ['semester' => '1st', 'is_active' => true],
            ['semester' => '2nd', 'is_active' => false],
        ];

        foreach ($terms as $term) {
            AcademicTerm::updateOrCreate(
                ['academic_year_id' => $year->id, 'semester' => $term['semester']],
                ['is_active' => $term['is_active']]
            );
        }
    }
}