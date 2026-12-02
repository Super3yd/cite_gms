<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Legacy 'activity_project' is kept (existing classes may still use
        // it) — new periods will seed 'activity' and 'project' separately
        // instead, and 'class_participation' is split out from 'attendance'.
        DB::statement("ALTER TABLE grading_components MODIFY COLUMN type ENUM(
            'quiz',
            'attendance',
            'class_participation',
            'assignment',
            'activity_project',
            'activity',
            'project',
            'exam'
        ) NOT NULL");
    }

    public function down(): void
    {
        // NOTE: this rollback will fail if any rows already use
        // class_participation / activity / project — reassign or delete
        // those rows first if you ever need to roll this back.
        DB::statement("ALTER TABLE grading_components MODIFY COLUMN type ENUM(
            'quiz',
            'activity_project',
            'assignment',
            'attendance',
            'exam'
        ) NOT NULL");
    }
};