<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Services\SubscriptionUsageService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class StorageMeterTest extends TestCase
{
    use RefreshDatabase;

    public function test_storage_meter_reports_real_tenant_file_usage(): void
    {
        $tenant = Tenant::create(['code' => 'TEN-STORAGE', 'name' => 'Storage Co', 'plan_tier' => 'starter', 'status' => 'active']);
        $other = Tenant::create(['code' => 'TEN-STORAGE-2', 'name' => 'Other Co', 'plan_tier' => 'starter', 'status' => 'active']);

        $service = app(SubscriptionUsageService::class);

        $this->assertSame(0, $service->measureTenantStorageMegabytes($tenant->id), 'A tenant with no files consumes no storage.');

        $dir = storage_path("app/public/products/{$tenant->id}");
        @mkdir($dir, 0755, true);
        file_put_contents("{$dir}/photo.jpg", str_repeat('a', 1200000));

        $otherDir = storage_path("app/public/products/{$other->id}");
        @mkdir($otherDir, 0755, true);
        file_put_contents("{$otherDir}/photo.jpg", str_repeat('b', 2000000));

        try {
            $this->assertSame(2, $service->measureTenantStorageMegabytes($tenant->id), '1.2 MB of files counts as 2 MB.');
            $this->assertSame(2, $service->getCurrentUsage($tenant->id, 'storage_megabytes'));
            $this->assertSame(2, $service->measureTenantStorageMegabytes($other->id), 'Other tenants are measured separately.');
        } finally {
            @unlink("{$dir}/photo.jpg");
            @rmdir($dir);
            @unlink("{$otherDir}/photo.jpg");
            @rmdir($otherDir);
        }
    }
}
