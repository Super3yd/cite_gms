<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->enum('gender', ['male', 'female'])->nullable()->after('year_level');
            $table->foreignId('program_id')->nullable()->after('course')->constrained('programs')->nullOnDelete();
        });

        DB::statement(
            'UPDATE students s
             JOIN (SELECT student_id, MAX(gender) AS gender FROM enrollments WHERE gender IS NOT NULL GROUP BY student_id) e
               ON e.student_id = s.id
             SET s.gender = e.gender'
        );

        DB::statement(
            'UPDATE students s
             JOIN programs p ON UPPER(TRIM(s.course)) = UPPER(p.code)
             SET s.program_id = p.id
             WHERE s.course IS NOT NULL'
        );

        DB::statement(
            'UPDATE students s
             JOIN (
                 SELECT e.student_id, MIN(cr.program_id) AS program_id
                 FROM enrollments e
                 JOIN class_records cr ON cr.id = e.class_record_id
                 GROUP BY e.student_id
             ) x ON x.student_id = s.id
             SET s.program_id = x.program_id
             WHERE s.program_id IS NULL'
        );
    }

    public function down(): void
    {
        Schema::table('students', function (Blueprint $table) {
            $table->dropForeign(['program_id']);
            $table->dropColumn(['program_id', 'gender']);
        });
    }
};