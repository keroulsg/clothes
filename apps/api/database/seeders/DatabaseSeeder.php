<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    use WithoutModelEvents;

    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        // Seed canonical SaaS plans, meters, and 17 features
        app(\App\Services\SubscriptionUsageService::class)->seedDefaultPlans();

        // Demo user only outside production: it has a known email and factory password.
        if (! app()->environment('production')) {
            User::firstOrCreate(
                ['email' => 'test@example.com'],
                User::factory()->make(['name' => 'Test User', 'email' => 'test@example.com'])->getAttributes()
            );
        }
    }
}
