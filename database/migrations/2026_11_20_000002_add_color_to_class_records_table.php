<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('class_records', 'color')) {
            Schema::table('class_records', function (Blueprint $table) {
                // null = use the automatic colour picked from the subject code
                $table->string('color', 7)->nullable()->after('id');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('class_records', 'color')) {
            Schema::table('class_records', function (Blueprint $table) {
                $table->dropColumn('color');
            });
        }
    }
};