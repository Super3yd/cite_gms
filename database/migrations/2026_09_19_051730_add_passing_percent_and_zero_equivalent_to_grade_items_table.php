<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grade_items', function (Blueprint $table) {
            $table->decimal('passing_percent', 5, 2)->nullable()->after('max_score');
            $table->decimal('zero_equivalent', 5, 2)->nullable()->after('passing_percent');
        });
    }

    public function down(): void
    {
        Schema::table('grade_items', function (Blueprint $table) {
            $table->dropColumn(['passing_percent', 'zero_equivalent']);
        });
    }
};