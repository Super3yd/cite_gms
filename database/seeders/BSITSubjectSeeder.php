<?php

namespace Database\Seeders;

use App\Models\Subject;
use Illuminate\Database\Seeder;

class BSITSubjectSeeder extends Seeder
{
    public function run(): void
    {
        $subjects = [
            ['code' => 'IT01', 'title' => 'Introduction to Computing', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT02', 'title' => 'Fundamentals of Programming', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT07', 'title' => 'Data Structure and Algorithms', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT08', 'title' => 'Integrative Programming and Technologies', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT09', 'title' => 'Human Computer Interaction', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT10', 'title' => '3D Designing', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT11', 'title' => 'Networking 1', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT16', 'title' => 'Information Management 2', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT17', 'title' => 'Quantitative Methods', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT18', 'title' => 'App. Development and Emerging Tech.', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT19', 'title' => 'IT Research Design and Methodologies', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT20', 'title' => 'Information Assurance and Security 1', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT-ELEC01', 'title' => 'Elective 1 (Advanced Web Development)', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT26', 'title' => 'Systems Administration and Maintenance', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT27', 'title' => 'Capstone Project 2', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT-ELEC04', 'title' => 'Elective 4 (Special Topic in IT)', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'ORATA1', 'title' => 'The Spirit of Nobility: The Life, Works and Philosophy of Dr. Pedro T. Orata', 'units' => 1, 'lec_hours' => 1, 'lab_hours' => 0],
            ['code' => 'ORATA2', 'title' => 'Fostering the Spirit of Nobility', 'units' => 1, 'lec_hours' => 1, 'lab_hours' => 0],
            ['code' => 'ORATA3', 'title' => 'Nobility in Action', 'units' => 1, 'lec_hours' => 1, 'lab_hours' => 0],
            ['code' => 'ORATA4', 'title' => 'Sharing the Nobility', 'units' => 1, 'lec_hours' => 1, 'lab_hours' => 0],
            ['code' => 'IT03', 'title' => 'Discrete Mathematics', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT04', 'title' => 'Computer Systems and Organization', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT05', 'title' => 'Multimedia Technologies', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT06', 'title' => 'Intermediate Programming', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT12', 'title' => 'Networking 2', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT13', 'title' => 'Web Development', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT14', 'title' => 'Mobile Development Application', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT15', 'title' => 'Information Management 1', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT21', 'title' => 'Information Assurance and Security 2', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT22', 'title' => 'Technoprenuership', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT23', 'title' => 'Social and Professional Issues', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT24', 'title' => 'Capstone Project 1', 'units' => 3, 'lec_hours' => 3, 'lab_hours' => 0],
            ['code' => 'IT-ELEC02', 'title' => 'Elective 2 (Advanced Mobile Application Development)', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT-ELEC03', 'title' => 'Elective 3 (Data Analytics)', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
            ['code' => 'IT28', 'title' => 'Practicum (486 Hours)', 'units' => 9, 'lec_hours' => 9, 'lab_hours' => 0],
            ['code' => 'IT25', 'title' => 'Systems Integration and Architecture', 'units' => 3, 'lec_hours' => 2, 'lab_hours' => 3],
        ];

        foreach ($subjects as $subject) {
            Subject::updateOrCreate(['code' => $subject['code']], $subject);
        }
    }
}