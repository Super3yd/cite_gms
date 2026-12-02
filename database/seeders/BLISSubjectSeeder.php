<?php

namespace Database\Seeders;

use App\Models\CurriculumSubject;
use App\Models\Program;
use App\Models\Subject;
use Illuminate\Database\Seeder;

class BLISSubjectSeeder extends Seeder
{
    public function run(): void
    {
        $program = Program::where('code', 'BLIS')->firstOrFail();

        $rows = [
            ['1st', 1, 'LIS 101', 'Introduction Library and Information Science', 3, 3, 0],
            ['1st', 1, 'SPT 01', 'School/Academic Librarianship', 3, 3, 0],
            ['1st', 1, 'PROF ELECT 1', 'Introduction to Computing', 3, 2, 1],
            ['1st', 1, 'ORATA 1', 'The Spirit of Nobility: The Life, Works and Philosophy of Dr. Pedro T. Orata', 1, 1, 0],
            ['1st', 2, 'LIS 103', 'Information Resources and Services I', 3, 3, 0],
            ['1st', 2, 'LIS 105', 'Organization of Information Resources I', 3, 3, 0],
            ['1st', 2, 'ICT 2', 'Web Technologies in Libraries and Information Centers', 3, 2, 1],
            ['1st', 2, 'SPT 03', 'Archives/Museum Management', 3, 3, 0],
            ['1st', 2, 'SPT 04', 'Philosophies and Principles of Teaching / The Teacher and the Community, School Culture & Organizational Leadership', 3, 3, 0],
            ['1st', 2, 'ORATA 2', 'Fostering the Spirit of Nobility', 1, 1, 0],
            ['1st', 3, 'LIS 107', 'Indexing and Abstracting', 3, 3, 0],
            ['1st', 3, 'LIS 111', 'Introduction to Records Management', 3, 3, 0],
            ['1st', 3, 'LIS 112', 'Research Writing I', 3, 3, 0],
            ['1st', 3, 'ICT 104', 'Programming Fundamentals', 3, 2, 1],
            ['1st', 3, 'ICT 105', 'System Analysis and Design in Libraries and Information Centers', 3, 2, 1],
            ['1st', 3, 'SPT 05', 'Technology for Teaching and Learning I', 3, 3, 0],
            ['1st', 3, 'SPT 06', 'Indigenous Knowledge and Multiculturalism', 3, 3, 0],
            ['1st', 3, 'ORATA 3', 'Nobility in Action', 1, 1, 0],
            ['1st', 4, 'ENTREP', 'Principles and Practices of Marketing in Librarianship', 3, 3, 0],
            ['1st', 4, 'LPR 101', 'Library Practice I (In-Campus) 200 Hours', 3, 3, 0],
            ['1st', 4, 'CA 2', 'Competency Appraisal II', 3, 3, 0],
            ['1st', 4, 'ORATA 4', 'Sharing the Nobility', 1, 1, 0],

            ['2nd', 1, 'LIS 102', 'Collection Management of Information Resources', 3, 3, 0],
            ['2nd', 1, 'ICT 101', 'Information Processing and Handling in Libraries and Information Centers', 3, 2, 1],
            ['2nd', 1, 'SPT 02', 'Special/Public Librarianship', 3, 3, 0],
            ['2nd', 2, 'LIS 104', 'Information Resources and Services II', 3, 3, 0],
            ['2nd', 2, 'LIS 106', 'Organization of Information Resources II', 3, 3, 0],
            ['2nd', 2, 'LIS 110', 'Library Materials for Children and Young Adults', 3, 3, 0],
            ['2nd', 2, 'ICT 103', 'Digital Librarians and Information Centers', 3, 2, 1],
            ['2nd', 2, 'PROF ELECT 2', 'System Integration and Architecture', 3, 2, 1],
            ['2nd', 3, 'LIS 108', 'Management of Libraries and Information Centers', 3, 3, 0],
            ['2nd', 3, 'LIS 109', 'Information Literacy', 3, 2, 1],
            ['2nd', 3, 'ICT 106', 'Database Design for Libraries', 3, 3, 0],
            ['2nd', 3, 'SPT 07', 'Technology for Teaching and Learning II', 3, 3, 0],
            ['2nd', 3, 'LIS 113', 'Research Writing II', 3, 3, 0],
            ['2nd', 3, 'SPT 08', 'Basic Nihongo', 3, 3, 0],
            ['2nd', 3, 'CA 1', 'Competency Appraisal I', 3, 3, 0],
            ['2nd', 3, 'PROF ELECT 3', 'Multimedia Technologies', 3, 2, 1],
            ['2nd', 4, 'LPR 102', 'Library Practice II (Off-Campus) 200 Hours', 3, 3, 0],
        ];

        foreach ($rows as [$semester, $year, $code, $title, $units, $lec, $lab]) {
            $subject = Subject::updateOrCreate(
                ['code' => $code],
                ['title' => $title, 'units' => $units, 'lec_hours' => $lec, 'lab_hours' => $lab]
            );

            CurriculumSubject::updateOrCreate(
                [
                    'program_id' => $program->id,
                    'subject_id' => $subject->id,
                    'semester' => $semester,
                ],
                ['year_level' => $year]
            );
        }
    }
}