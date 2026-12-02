<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * Row format: [code, title, units, lec, lab, prerequisite, category]
 * BSIT: lec/lab are hours. BLIS: lec/lab are as printed on the CMO form.
 * Categories (BSIT summary of units): general, major, elective, mandated, other.
 *
 * Safe to re-run: rows are matched on (program, code) and updated.
 */
class CurriculumEntrySeeder extends Seeder
{
    public function run(): void
    {
        foreach (['BSIT' => $this->bsit(), 'BLIS' => $this->blis()] as $program => $blocks) {
            foreach ($blocks as [$year, $semester, $rows]) {
                foreach ($rows as $i => $r) {
                    [$code, $title, $units, $lec, $lab, $prereq, $category] = $r;

                    DB::table('curriculum_entries')->updateOrInsert(
                        ['program' => $program, 'code' => $code],
                        [
                            'year_level' => $year,
                            'semester' => $semester,
                            'sort_order' => $i + 1,
                            'title' => $title,
                            'units' => $units,
                            'lec' => $lec,
                            'lab' => $lab,
                            'prerequisite' => $prereq,
                            'category' => $category,
                            'created_at' => now(),
                            'updated_at' => now(),
                        ]
                    );
                }
            }
        }

        $this->fillSignatories();
    }

    /** Fill signatory names only where the admin has not set them yet. */
    private function fillSignatories(): void
    {
        $defaults = [
            'college_dean' => 'Danilo B. Dorado, DIT',
            'program_head_bsit' => 'Lorie Jelene M. Paragas, LPT, MIT',
            'program_head_blis' => 'Shalyn B. Lipadan, RL, MLIS',
            'vp_academic_affairs' => 'Josephine S. Lambinicio, Ed.D.',
        ];

        $row = DB::table('settings')->first();

        if (! $row) {
            DB::table('settings')->insert($defaults + ['created_at' => now(), 'updated_at' => now()]);

            return;
        }

        $fill = [];
        foreach ($defaults as $col => $value) {
            if (empty($row->{$col})) {
                $fill[$col] = $value;
            }
        }

        if ($fill) {
            DB::table('settings')->where('id', $row->id)->update($fill + ['updated_at' => now()]);
        }
    }

    private function bsit(): array
    {
        return [
            [1, 1, [
                ['GECC 1', 'Understanding the Self', 3, 3, 0, null, 'general'],
                ['GECC 3', 'The Contemporary World', 3, 3, 0, null, 'general'],
                ['GECC 4', 'Mathematics in the Modern World', 3, 3, 0, null, 'general'],
                ['GECC 6', 'Art Appreciation', 3, 3, 0, null, 'general'],
                ['GECC 10', "Filipino sa Iba't Ibang Disiplina", 3, 3, 0, null, 'general'],
                ['IT01', 'Introduction to Computing', 3, 2, 3, null, 'major'],
                ['IT02', 'Fundamentals of Programming', 3, 2, 3, null, 'major'],
                ['NSTP 1', 'Civic Welfare Training Service 1', 3, 3, 0, null, 'mandated'],
                ['PATHFIT 1', 'Movement Competency Training - MCT', 2, 2, 0, null, 'mandated'],
                ['ORATA 1', 'The Spirit of Nobility: The Life, Works and Philosophy of Dr. Pedro T. Orata', 1, 1, 0, null, 'other'],
            ]],
            [1, 2, [
                ['GECC 2', 'Purposive Communication', 3, 3, 0, null, 'general'],
                ['GECC 5', 'Readings in Philippine History', 3, 3, 0, null, 'general'],
                ['IT03', 'Discrete Mathematics', 3, 3, 0, 'GECC 4', 'major'],
                ['IT04', 'Computer Systems and Organization', 3, 2, 3, 'IT01', 'major'],
                ['IT05', 'Multimedia Technologies', 3, 2, 3, 'IT01', 'major'],
                ['IT06', 'Intermediate Programming', 3, 2, 3, 'IT02', 'major'],
                ['NSTP 2', 'Civic Welfare Training Service 2', 3, 3, 0, 'NSTP 1', 'mandated'],
                ['PATHFIT 2', 'Exercise-Based Fitness Activities', 2, 2, 0, 'PATHFIT 1', 'mandated'],
            ]],
            [2, 1, [
                ['GECC 9', 'The Life and Works of Rizal', 3, 3, 0, null, 'general'],
                ['GEC ELEC 6', 'Gender and Society', 3, 3, 0, null, 'other'],
                ['IT07', 'Data Structure and Algorithms', 3, 2, 3, 'IT06', 'major'],
                ['IT08', 'Integrative Programming and Technologies', 3, 2, 3, 'IT06', 'major'],
                ['IT09', 'Integrative Programming and Technologies', 3, 2, 3, 'IT06', 'major'], // CHECK: printed as IT08 twice
                ['IT10', '3D Designing', 3, 2, 3, 'IT05', 'major'],
                ['IT11', 'Networking 1', 3, 2, 3, 'IT04', 'major'],
                ['PATHFIT 3', 'Dance and Group Exercise', 2, 2, 0, 'PATHFIT 2', 'mandated'],
                ['ORATA 2', 'Fostering the Spirit of Nobility', 1, 1, 0, null, 'other'],
            ]],
            [2, 2, [
                ['GECC 7', 'Ethics', 3, 3, 0, null, 'general'],
                ['GECC 8', 'Science, Technology and Society', 3, 3, 0, null, 'general'],
                ['GEC ELEC 10', 'Occupational Safety and Health', 3, 3, 0, null, 'other'],
                ['IT12', 'Networking 2', 3, 2, 3, 'IT11', 'major'],
                ['IT13', 'Web Development', 3, 2, 3, 'IT08', 'major'],
                ['IT14', 'Mobile Development Application', 3, 2, 3, 'IT08', 'major'],
                ['IT15', 'Information Management 1', 3, 2, 3, 'IT07', 'major'],
                ['PATHFIT 4', 'Sports, Martial Arts and Outdoor and Adventure Activities', 2, 2, 0, 'PATHFIT 3', 'mandated'],
            ]],
            [3, 1, [
                ['GEC ELEC 13', 'Business Communication', 3, 3, 0, null, 'other'],
                ['IT16', 'Information Management 2', 3, 2, 3, 'IT15', 'major'],
                ['IT17', 'Quantitative Methods', 3, 3, 0, 'IT03', 'major'],
                ['IT18', 'App. Development and Emerging Technologies', 3, 2, 3, 'IT14', 'major'],
                ['IT19', 'IT Research Design and Methodologies', 3, 3, 0, 'IT15', 'major'],
                ['IT20', 'Information Assurance and Security 1', 3, 2, 3, 'IT12, IT15', 'major'],
                ['IT ELEC 01', 'Elective 1 (Advanced Web Development)', 3, 2, 3, null, 'elective'],
                ['ORATA 3', 'Nobility in Action', 1, 1, 0, null, 'other'],
            ]],
            [3, 2, [
                ['IT21', 'Information Assurance and Security 2', 3, 2, 3, 'IT20', 'major'],
                ['IT22', 'Technopreneurship', 3, 3, 0, 'IT19', 'major'],
                ['IT23', 'Social and Professional Issues', 3, 3, 0, 'IT20', 'major'],
                ['IT24', 'Capstone Project 1', 3, 3, 0, 'IT16, IT19', 'major'],
                ['IT ELEC 02', 'Elective 2 (Advanced Mobile Application Development)', 3, 2, 3, null, 'elective'],
                ['IT ELEC 03', 'Elective 3 (Data Analytics)', 3, 2, 3, null, 'elective'],
            ]],
            [3, 3, [
                ['GEC ELEC 11', "Personality Dev't for Workplace Success", 3, 3, 0, null, 'other'],
                ['IT25', 'Systems Integration and Architecture', 3, 2, 3, 'IT24', 'major'],
            ]],
            [4, 1, [
                ['IT26', 'Systems Administration and Maintenance', 3, 2, 3, 'IT25', 'major'],
                ['IT27', 'Capstone Project 2', 3, 3, 0, 'IT25', 'major'],
                ['IT ELEC 04', 'Elective 4 (Topic in IT)', 3, 2, 3, null, 'elective'],
                ['ORATA 4', 'Sharing the Nobility', 1, 1, 0, null, 'other'],
            ]],
            [4, 2, [
                ['IT28', 'Practicum (486 Hours)', 9, 9, 0, 'IT27', 'major'],
            ]],
        ];
    }

    private function blis(): array
    {
        return [
            [1, 1, [
                ['GECC 1', 'Understanding the Self', 3, 3, 0, null, null],
                ['GECC 2', 'Purposive Communication', 3, 3, 0, null, null],
                ['GECC 3', 'Contemporary World', 3, 3, 0, null, null],
                ['LIS 101', 'Introduction to Library and Information Science', 3, 3, 0, null, null],
                ['SpT 01', 'School/Academic Librarianship', 3, 3, 0, null, null],
                ['Prof. Elect. 1', 'Introduction to Computing', 3, 2, 1, null, null],
                ['NSTP 1', 'Civic Welfare Training Service', 3, 3, 0, null, null],
                ['PATHFIT 1', 'Movement Competency Training or MCT', 2, 2, 0, null, null],
                ['ORATA 1', 'The Spirit of Nobility: The life, works and Philosophy of Pedro T. Orata', 1, 1, 0, null, null],
            ]],
            [1, 2, [
                ['GECC 4', 'Mathematics in the Modern World', 3, 3, 0, null, null],
                ['GECC 5', 'Readings in Philippine History', 3, 3, 0, null, null],
                ['GECC 10', "Filipino sa Iba't Ibang Disiplina", 3, 3, 0, null, null],
                ['GLEC 1', 'Masterpieces of the World Literature', 3, 3, 0, null, null],
                ['LIS 102', 'Collection Management of Information Resources', 3, 3, 0, 'LIS 101', null],
                ['ICT 101', 'Information Processing and Handling in Libraries and Information Centers', 3, 2, 1, null, null],
                ['SpT 02', 'Special/Public Librarianship', 3, 3, 0, 'SpT 01', null],
                ['NSTP 2', 'Civic Welfare Training Service', 3, 3, 0, 'NSTP 1', null],
                ['PATHFIT 2', 'Exercise-Based Fitness Activities', 2, 2, 0, 'PATHFIT 1', null],
            ]],
            [2, 1, [
                ['GECC 6', 'Art Appreciation', 3, 3, 0, null, null],
                ['GECC 7', 'Ethics', 3, 3, 0, null, null],
                ['GECC 8', 'Science, Technology and Society', 3, 3, 0, null, null],
                ['LIS 103', 'Information Resources and Services 1', 3, 3, 0, 'LIS 102', null],
                ['LIS 105', 'Organization of Information Resources 1', 3, 3, 0, 'LIS 102', null],
                ['ICT 2', 'Web Technologies in Libraries and Information Centers', 3, 2, 1, 'ICT 101', null],
                ['SpT 03', 'Archives/Museum Management', 3, 3, 0, 'SpT 02', null],
                ['SpT 04', 'Philosophies and Principles of Teaching/ The Teacher and the Community, School Culture & Organizational Leadership', 3, 3, 0, 'SpT 02', null],
                ['PATHFIT 3', 'Dance and Group Exercise', 2, 2, 0, 'PATHFIT 1 & 2', null],
                ['ORATA 2', 'Fostering the Spirit of Nobility', 1, 1, 0, null, null],
            ]],
            [2, 2, [
                ['GECC 9', 'Life and Works of Jose Rizal', 3, 3, 0, null, null],
                ['GLEC 2', 'Gender and Society', 3, 3, 0, null, null],
                ['LIS 104', 'Information Resources & Services II', 3, 3, 0, 'LIS 103', null],
                ['LIS 106', 'Organization of Information Sources & Services II', 3, 3, 0, 'LIS 105', null],
                ['LIS 110', 'Library Materials for Children and Young Adults', 3, 2, 1, 'LIS 102', null],
                ['ICT 103', 'Digital Librarians and Information Centers', 3, 2, 1, 'ICT 102', null],
                ['Prof. Elect. 2', 'System Integration and Architecture', 3, 2, 1, null, null],
                ['PATHFIT 4', 'Sports, Martial Arts and Outdoor and Adventure Activities', 2, 2, 0, 'PATHFIT 3', null],
            ]],
            [3, 1, [
                ['LIS 107', 'Indexing and Abstracting', 3, 3, 0, 'LIS 106', null],
                ['LIS 111', 'Introduction to Records Mgmt.', 3, 3, 0, 'LIS 110', null],
                ['ICT 104', 'Programming Fundamentals', 3, 2, 1, 'LIS 103', null],
                ['LIS 112', 'Research Writing 1', 3, 3, 0, 'LIS 106', null],
                ['ICT 105', 'System Analysis and Design in Libraries and Information Centers', 3, 2, 1, 'ICT 103', null], // units blank on form; 3 matches printed total of 25
                ['SpT 05', 'Technology for Teaching and Learning 1', 3, 3, 0, 'SpT 04', null],
                ['SpT 06', 'Indigenous Knowledge and Multiculturalism', 3, 3, 0, 'SpT 04', null],
                ['Entrep', 'Principles and Practices of Marketing in Librarianship', 3, 3, 0, null, null],
                ['ORATA 3', 'Nobility in Action', 1, 1, 0, null, null],
            ]],
            [3, 2, [
                ['LIS 108', 'Management of Libraries and Information Centers', 3, 3, 0, 'LIS 107', null],
                ['LIS 109', 'Information Literacy', 3, 3, 0, 'LIS 107', null],
                ['ICT 106', 'Database Design for Libraries', 3, 2, 1, 'ICT 105', null], // printed 2 units; 3 matches printed total of 24
                ['LIS 113', 'Research Writing 2', 3, 3, 0, 'LIS 112', null],
                ['SpT 07', 'Technology for Teaching and Learning 2', 3, 3, 0, 'SpT 05', null],
                ['SpT 08', 'Basic Nihongo', 3, 3, 0, 'SpT 06', null],
                ['CA 1', 'Competency Appraisal 1', 3, 3, 0, 'LIS 105', null],
                ['Prof. Elective 3 / IT 105', 'Multimedia Technologies', 3, 2, 1, null, null], // printed 2 units; 3 matches printed total of 24
            ]],
            [4, 1, [
                ['LPR 101', 'Library Practice 1 (In-Campus) 200 Hours', 3, 3, 0, 'LIS 113', null],
                ['CA 2', 'Competency Appraisal 2', 3, 3, 0, 'CA 1', null],
                ['ORATA 4', 'Sharing the Spirit of Nobility', 1, 1, 0, null, null],
            ]],
            [4, 2, [
                ['LPR 102', 'Library Practice II', 3, 3, 0, 'LPR 101', null],
            ]],
        ];
    }
}