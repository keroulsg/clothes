<?php

namespace Tests\Feature;

use App\Models\Payroll;
use App\Models\PayrollPayment;
use App\Models\Tenant;
use App\Models\User;
use App\Services\PayrollService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class PayrollPaymentIdempotencyTest extends TestCase
{
    use RefreshDatabase;

    public function test_repeated_payroll_payment_with_same_key_is_recorded_once(): void
    {
        $tenant = Tenant::create(['code' => 'TEN-PAY-IDEM', 'name' => 'Payroll Idem Co', 'plan_tier' => 'starter', 'status' => 'active']);
        $user = User::factory()->create(['tenant_id' => $tenant->id, 'role' => 'company_owner', 'is_active' => true]);
        app()->instance('current_tenant_id', $tenant->id);

        $payroll = Payroll::create([
            'tenant_id' => $tenant->id,
            'payroll_period' => '2026-12',
            'period_start' => '2026-12-01',
            'period_end' => '2026-12-31',
            'total_gross' => 10000,
            'total_deductions' => 0,
            'total_net' => 10000,
            'total_paid' => 0,
            'status' => 'approved',
        ]);

        $service = app(PayrollService::class);
        $payload = [
            'amount' => 4000,
            'payment_date' => '2026-12-02',
            'payment_method' => 'cash',
            'idempotency_key' => 'PAY-RETRY-0001',
        ];

        $first = $service->recordPayrollPayment($payroll->id, $payload, $user->id);
        $second = $service->recordPayrollPayment($payroll->id, $payload, $user->id);

        $this->assertSame($first->id, $second->id, 'A retried payroll payment must return the original voucher.');
        $this->assertSame(1, PayrollPayment::where('tenant_id', $tenant->id)->count());
        $this->assertEquals(4000.0, (float) $payroll->fresh()->total_paid, 'The payroll must be debited once only.');
    }
}
