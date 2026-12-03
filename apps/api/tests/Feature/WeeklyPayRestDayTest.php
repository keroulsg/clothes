<?php

namespace Tests\Feature;

use App\Models\Branch;
use App\Models\Employee;
use App\Models\PayrollItem;
use App\Models\Tenant;
use App\Services\PayrollService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

/**
 * أسبوع العمل: 6 أيام عمل + يوم إجازة أسبوعية مدفوع. الأجر الأسبوعي يغطي 7 أيام تقويمية
 * وعدد أيام الفترة شامل لطرفيها. لا خصم ضريبة دخل ولا تأمينات في المسير حالياً.
 */
class WeeklyPayRestDayTest extends TestCase
{
    use RefreshDatabase;

    private function netFor(string $from, string $to): PayrollItem
    {
        $tenant = Tenant::withoutGlobalScopes()->create([
            'name' => 'مصنع الأسبوعي',
            'code' => 'TEN-WK-' . uniqid(),
            'subdomain' => 'wk-' . uniqid(),
            'status' => 'active',
            'plan_tier' => 'professional',
        ]);
        $branch = Branch::create([
            'tenant_id' => $tenant->id, 'name' => 'الرئيسي', 'code' => 'BR-WK-' . uniqid(),
            'type' => 'factory', 'is_main' => true, 'is_active' => true,
        ]);
        $emp = Employee::create([
            'tenant_id' => $tenant->id, 'branch_id' => $branch->id, 'employee_code' => 'EMP-WK',
            'name' => 'عامل أسبوعي', 'department' => 'cutting', 'job_title' => 'مساعد',
            'pay_type' => 'weekly', 'weekly_rate' => 1000.0, 'is_active' => true,
        ]);

        $payroll = app(PayrollService::class)->generatePayroll($tenant->id, 'WK-' . uniqid(), $from, $to, 'draft');

        return PayrollItem::where('payroll_id', $payroll->id)->where('employee_id', $emp->id)->firstOrFail();
    }

    public function test_seven_day_period_is_one_paid_week_with_no_tax_or_insurance(): void
    {
        $item = $this->netFor('2026-11-01', '2026-11-07');
        $this->assertEquals(1000.0, (float) $item->net_salary);
        $this->assertEquals(0.0, (float) $item->total_deductions);
    }

    public function test_eight_day_period_counts_two_weeks_not_one(): void
    {
        $item = $this->netFor('2026-11-01', '2026-11-08');
        $this->assertEquals(2000.0, (float) $item->net_salary);
    }
}
