<?php

namespace App\Policies;

use App\Models\GradingComponent;
use App\Models\User;

class GradingComponentPolicy
{
    public function manage(User $user, GradingComponent $component): bool
    {
        return (int) $component->classRecord->instructor_id === (int) $user->id;
    }
}