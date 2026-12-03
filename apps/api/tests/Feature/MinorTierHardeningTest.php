<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\File;
use Tests\TestCase;

class MinorTierHardeningTest extends TestCase
{
    use RefreshDatabase;

    private function owner(): User
    {
        $tenant = Tenant::create([
            'code' => 'TEN-MT-01',
            'name' => 'Minor Tier Factory',
            'subdomain' => 'minor-tier',
            'plan_tier' => 'enterprise',
            'status' => 'active',
            'settings' => ['subscription' => ['is_paid' => true]],
        ]);

        return User::create([
            'tenant_id' => $tenant->id,
            'name' => 'Owner',
            'email' => 'owner@minor.test',
            'password' => bcrypt('password123'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);
    }

    public function test_backup_status_reports_no_backup_when_none_exists(): void
    {
        $dir = storage_path('app/private/backups/database');
        File::deleteDirectory($dir);

        $res = $this->actingAs($this->owner(), 'sanctum')->getJson('/api/v1/tenant/backup/status');

        $res->assertOk();
        $res->assertJsonPath('has_backup', false);
        $this->assertNull($res->json('latest_backup_date'));
    }

    public function test_backup_status_reports_latest_real_backup(): void
    {
        $dir = storage_path('app/private/backups/database');
        File::ensureDirectoryExists($dir);
        $file = $dir . '/minor-tier-test.sql';
        file_put_contents($file, '-- test');

        try {
            $res = $this->actingAs($this->owner(), 'sanctum')->getJson('/api/v1/tenant/backup/status');
            $res->assertOk();
            $res->assertJsonPath('has_backup', true);
            $this->assertNotNull($res->json('latest_backup_date'));
        } finally {
            @unlink($file);
        }
    }

    public function test_seeder_creates_demo_user_outside_production_only(): void
    {
        (new DatabaseSeeder())->run();
        $this->assertTrue(User::where('email', 'test@example.com')->exists());

        User::where('email', 'test@example.com')->delete();
        $this->app['env'] = 'production';
        (new DatabaseSeeder())->run();
        $this->assertFalse(User::where('email', 'test@example.com')->exists());
    }
}
