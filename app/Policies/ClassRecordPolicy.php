<?php

namespace App\Policies;

use App\Models\ClassRecord;
use App\Models\User;

class ClassRecordPolicy
{
    public function view(User $user, ClassRecord $classRecord): bool
    {
        return (int) $classRecord->instructor_id === (int) $user->id;
    }

    
    public function manage(User $user, ClassRecord $classRecord): bool
    {
        return $this->view($user, $classRecord);
    }

    public function delete(User $user, ClassRecord $classRecord): bool
    {
        return $this->view($user, $classRecord);
    }
}