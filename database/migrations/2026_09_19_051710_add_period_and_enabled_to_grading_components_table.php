<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('grading_components', 'period')) {
            Schema::table('grading_components', function (Blueprint $table) {
                $table->enum('period', ['prelim', 'midterm', 'finals'])->after('type');
            });
        }

        if (!Schema::hasColumn('grading_components', 'enabled')) {
            Schema::table('grading_components', function (Blueprint $table) {
                $table->boolean('enabled')->default(true)->after('passing_percent');
            });
        }
    }

    public function down(): void
    {
        Schema::table('grading_components', function (Blueprint $table) {
            $columns = array_filter(['period', 'enabled'], fn ($c) => Schema::hasColumn('grading_components', $c));
            if ($columns) {
                $table->dropColumn($columns);
            }
        });
    }
};