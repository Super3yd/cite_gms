<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('signatory_options', function (Blueprint $table) {
            $table->id();
            $table->string('role', 40);
            $table->string('name');
            $table->timestamps();

            $table->unique(['role', 'name']);
        });

        Schema::table('class_records', function (Blueprint $table) {
            $table->string('college_dean')->nullable()->after('lab_room');
            $table->string('program_head')->nullable()->after('college_dean');
            $table->string('university_registrar')->nullable()->after('program_head');
            $table->string('vp_academic_affairs')->nullable()->after('university_registrar');
        });
    }

    public function down(): void
    {
        Schema::table('class_records', function (Blueprint $table) {
            $table->dropColumn(['college_dean', 'program_head', 'university_registrar', 'vp_academic_affairs']);
        });

        Schema::dropIfExists('signatory_options');
    }
};