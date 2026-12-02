<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::statement("ALTER TABLE grading_components MODIFY COLUMN `type` ENUM('quiz','attendance','class_participation','graded_recitation','assignment','activity','project','exam') NOT NULL");
    }

    public function down(): void
    {
        DB::table('grading_components')->where('type', 'graded_recitation')->delete();

        DB::statement("ALTER TABLE grading_components MODIFY COLUMN `type` ENUM('quiz','attendance','class_participation','assignment','activity','project','exam') NOT NULL");
    }
};