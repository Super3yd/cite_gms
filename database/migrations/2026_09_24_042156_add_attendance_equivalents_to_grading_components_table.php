<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Per-component (per class + period) customizable grade equivalents for
     * the P/L/E/A attendance codes. Null means "use the default" (100/90/85/65),
     * so existing rows keep working exactly as before until an instructor
     * explicitly customizes them.
     */
    public function up(): void
    {
        Schema::table('grading_components', function (Blueprint $table) {
            if (! Schema::hasColumn('grading_components', 'attendance_present')) {
                $table->decimal('attendance_present', 5, 2)->nullable()->after('enabled');
            }
            if (! Schema::hasColumn('grading_components', 'attendance_late')) {
                $table->decimal('attendance_late', 5, 2)->nullable()->after('attendance_present');
            }
            if (! Schema::hasColumn('grading_components', 'attendance_excused')) {
                $table->decimal('attendance_excused', 5, 2)->nullable()->after('attendance_late');
            }
            if (! Schema::hasColumn('grading_components', 'attendance_absent')) {
                $table->decimal('attendance_absent', 5, 2)->nullable()->after('attendance_excused');
            }
        });
    }

    public function down(): void
    {
        Schema::table('grading_components', function (Blueprint $table) {
            $table->dropColumn(['attendance_present', 'attendance_late', 'attendance_excused', 'attendance_absent']);
        });
    }
};