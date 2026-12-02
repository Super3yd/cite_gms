<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasColumn('enrollments', 'dropped_at')) {
            return;
        }

        Schema::table('enrollments', function (Blueprint $table) {
            $table->timestamp('dropped_at')->nullable()->after('gender');
        });
    }

    public function down(): void
    {
        if (Schema::hasColumn('enrollments', 'dropped_at')) {
            Schema::table('enrollments', function (Blueprint $table) {
                $table->dropColumn('dropped_at');
            });
        }
    }
};