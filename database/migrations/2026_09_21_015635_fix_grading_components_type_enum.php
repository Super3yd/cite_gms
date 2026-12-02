<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // First, update any existing rows using the old value so they aren't
        // orphaned once the enum no longer allows 'laboratory'.
        DB::table('grading_components')
            ->where('type', 'laboratory')
            ->update(['type' => 'activity_project']);

        DB::statement("ALTER TABLE grading_components MODIFY COLUMN type ENUM('quiz', 'activity_project', 'assignment', 'attendance', 'exam') NOT NULL");
    }

    public function down(): void
    {
        DB::table('grading_components')
            ->where('type', 'activity_project')
            ->update(['type' => 'laboratory']);

        DB::statement("ALTER TABLE grading_components MODIFY COLUMN type ENUM('quiz', 'laboratory', 'assignment', 'attendance', 'exam') NOT NULL");
    }
};