<?php

namespace App\Policies;

use App\Models\GradeItem;
use App\Models\User;

class GradeItemPolicy
{
    public function manage(User $user, GradeItem $item): bool
    {
        return (int) $item->component->classRecord->instructor_id === (int) $user->id;
    }
}