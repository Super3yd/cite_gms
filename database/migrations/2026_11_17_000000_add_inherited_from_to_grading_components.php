<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('grading_components', function (Blueprint $table) {
            $table->foreignId('inherited_from_class_record_id')
                ->nullable()
                ->after('enabled')
                ->constrained('class_records')
                ->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('grading_components', function (Blueprint $table) {
            $table->dropConstrainedForeignId('inherited_from_class_record_id');
        });
    }
};