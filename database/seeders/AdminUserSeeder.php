<?php

namespace Database\Seeders;

use App\Models\Admin;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminUserSeeder extends Seeder
{
    public function run(): void
    {
        $accounts = [
        ['email' => 'imbaedward33@gmail.com', 'name' => 'CITE Administrator', 'role' => 'admin'],
        ['email' => 'dangli11edward@gmail.com', 'name' => 'CITE Super Administrator', 'role' => 'super_admin'],
    ];

        foreach ($accounts as $account) {
            $admin = Admin::firstOrNew(['email' => $account['email']]);

            $admin->forceFill([
                'name' => $account['name'],
                'password' => Hash::make('password'),
                'role' => $account['role'],
                'is_active' => true,
                'email_verified_at' => now(),
            ])->save();
        }
    }
}