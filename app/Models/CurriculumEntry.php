<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CurriculumEntry extends Model
{
    protected $fillable = [
        'program', 'year_level', 'semester', 'sort_order', 'code', 'title',
        'units', 'lec', 'lab', 'prerequisite', 'category',
    ];
}