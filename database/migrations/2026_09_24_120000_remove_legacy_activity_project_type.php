<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Clean out any leftover legacy 'activity_project' components now
        // that Activity and Project are separate. Delete children first in
        // case the FKs aren't set to cascade.
        $legacyComponentIds = DB::table('grading_components')
            ->where('type', 'activity_project')
            ->pluck('id');

        if ($legacyComponentIds->isNotEmpty()) {
            $legacyItemIds = DB::table('grade_items')
                ->whereIn('grading_component_id', $legacyComponentIds)
                ->pluck('id');

            if ($legacyItemIds->isNotEmpty()) {
                DB::table('grades')->whereIn('grade_item_id', $legacyItemIds)->delete();
                DB::table('grade_items')->whereIn('id', $legacyItemIds)->delete();
            }

            DB::table('grading_components')->whereIn('id', $legacyComponentIds)->delete();
        }

        DB::statement("ALTER TABLE grading_components MODIFY COLUMN type ENUM(
            'quiz',
            'attendance',
            'class_participation',
            'assignment',
            'activity',
            'project',
            'exam'
        ) NOT NULL");
    }

    public function down(): void
    {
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
};