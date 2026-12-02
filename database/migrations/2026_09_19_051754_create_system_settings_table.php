<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('system_settings', function (Blueprint $table) {
            $table->id();
            $table->decimal('passing_grade', 5, 2)->default(75);
            $table->decimal('attendance_present', 5, 2)->default(100);
            $table->decimal('attendance_late', 5, 2)->default(90);
            $table->decimal('attendance_excused', 5, 2)->default(85);
            $table->decimal('attendance_absent', 5, 2)->default(65);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('system_settings');
    }
};