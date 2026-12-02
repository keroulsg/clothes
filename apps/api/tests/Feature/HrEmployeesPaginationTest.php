<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Employee;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class HrEmployeesPaginationTest extends TestCase
{
    use RefreshDatabase;

    public function test_employees_endpoint_honours_per_page_and_reports_the_real_total(): void
    {
        $tenant = Tenant::create(['code' => 'TEN-HR-PAGE', 'name' => 'HR Paging Co', 'plan_tier' => 'pro', 'status' => 'active']);
        $owner = User::factory()->create(['tenant_id' => $tenant->id, 'role' => 'company_owner', 'is_active' => true]);
        $branch = Branch::create(['tenant_id' => $tenant->id, 'name' => 'Main', 'code' => 'BR-1']);

        for ($i = 1; $i <= 7; $i++) {
            Employee::create([
                'tenant_id' => $tenant->id,
                'branch_id' => $branch->id,
                'employee_code' => 'EMP-' . $i,
                'name' => 'Worker ' . $i,
                'job_title' => 'Tailor',
                'department' => 'sewing',
                'pay_type' => 'piece_rate',
                'hire_date' => '2026-01-01',
                'is_active' => true,
            ]);
        }

        Sanctum::actingAs($owner);
        app()->instance('current_tenant_id', $tenant->id);

        $firstPage = $this->getJson('/api/v1/hr/employees?per_page=5');
        $firstPage->assertStatus(200);
        $this->assertCount(5, $firstPage->json('data'));
        $this->assertSame(7, $firstPage->json('total'));
        $this->assertSame(2, $firstPage->json('last_page'));

        $secondPage = $this->getJson('/api/v1/hr/employees?per_page=5&page=2');
        $secondPage->assertStatus(200);
        $this->assertCount(2, $secondPage->json('data'), 'The second page holds the workers past the first page, not a repeat of page one.');
    }
}
