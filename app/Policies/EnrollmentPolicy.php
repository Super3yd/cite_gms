<?php

namespace App\Policies;

use App\Models\Enrollment;
use App\Models\User;

class EnrollmentPolicy
{
    public function update(User $user, Enrollment $enrollment): bool
    {
        return (int) $enrollment->classRecord->instructor_id === (int) $user->id;
    }

    public function delete(User $user, Enrollment $enrollment): bool
    {
        return $this->update($user, $enrollment);
    }
}