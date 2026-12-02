<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class AcademicYear extends Model
{
    use HasFactory;

    protected $fillable = ['year_start', 'year_end'];

    public function terms(): HasMany
    {
        return $this->hasMany(AcademicTerm::class);
    }
}
