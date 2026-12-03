<?php

namespace Tests\Feature;

use App\Models\SubscriptionPaymentRequest;
use App\Models\SubscriptionPlan;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WaslatWorshUniformCommercialGatingTest extends TestCase
{
    use RefreshDatabase;

    protected User $platformAdmin;
    protected string $platformAdminToken;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
        Storage::fake('local');

        $platformTenant = Tenant::create([
            'code' => 'PLATFORM-ADMIN',
            'name' => 'GarmentOS Platform Operations',
            'subdomain' => 'admin-root',
            'status' => 'active',
            'plan_tier' => 'enterprise',
        ]);

        $this->platformAdmin = User::create([
            'tenant_id' => $platformTenant->id,
            'name' => 'Super Administrator',
            'email' => 'admin.waslat@garmentos.test',
            'password' => \Illuminate\Support\Facades\Hash::make('AdminPass123!'),
            'role' => 'platform_admin',
            'is_active' => true,
        ]);
        $this->platformAdminToken = $this->platformAdmin->createToken('admin')->plainTextToken;
    }

    public function test_waslat_worsh_registration_creates_account_in_pending_payment_with_instructions(): void
    {
        $payload = [
            'company_name' => 'دار النخبة للأزياء الحديثة',
            'owner_name' => 'كريم علام',
            'email' => 'waslat.uniform@garmentos.test',
            'phone' => '01220821706',
            'password' => 'Password123!@#',
            'plan_tier' => 'ww_starter_5',
        ];

        $response = $this->postJson('/api/v1/auth/register-company', $payload);

        $response->assertStatus(201)
            ->assertJsonPath('tenant.status', 'pending_payment')
            ->assertJsonPath('tenant.tenant_type', 'marketplace_requester')
            ->assertJsonPath('tenant.plan_tier', 'ww_starter_5')
            ->assertJsonPath('tenant.payment_required', true)
            ->assertJsonPath('tenant.has_active_access', false)
            ->assertJsonPath('payment_instructions.plan_code', 'ww_starter_5')
            ->assertJsonPath('payment_instructions.plan_price', 300)
            ->assertJsonPath('payment_instructions.phone_support', '01220821706');

        $this->assertDatabaseHas('tenants', [
            'name' => 'دار النخبة للأزياء الحديثة',
            'status' => 'pending_payment',
            'tenant_type' => 'marketplace_requester',
            'plan_tier' => 'ww_starter_5',
        ]);

        $this->assertDatabaseHas('marketplace_requester_subscriptions', [
            'plan_code' => 'ww_starter_5',
            'status' => 'pending_approval',
            'allowed_rfq_count' => 0,
        ]);
    }

    public function test_waslat_worsh_user_full_payment_gating_and_admin_approval_lifecycle(): void
    {
        // 1. إنشاء الحساب
        $regResponse = $this->postJson('/api/v1/auth/register-company', [
            'company_name' => 'ورشة ومصنع الفخامة',
            'owner_name' => 'هاني رضوان',
            'email' => 'hani@waslat.test',
            'phone' => '01220821706',
            'password' => 'Password123!@#',
            'plan_tier' => 'ww_starter_5',
        ]);

        $regResponse->assertStatus(201);
        $userToken = $regResponse->json('token');
        $tenantId = $regResponse->json('tenant.id');

        // 2. التحقق من أن محاولة تسجيل الدخول تُرجع payment_required وحساب غير نشط
        $loginRes = $this->postJson('/api/v1/auth/login', [
            'email' => 'hani@waslat.test',
            'password' => 'Password123!@#',
        ]);

        $loginRes->assertStatus(200)
            ->assertJsonPath('tenant.status', 'pending_payment')
            ->assertJsonPath('tenant.is_paid', false)
            ->assertJsonPath('tenant.has_active_access', false)
            ->assertJsonPath('tenant.payment_required', true);

        // 3. رفع إيصال السداد
        $receipt = UploadedFile::fake()->image('instapay_proof.jpg', 600, 800);
        $paymentRes = $this->withHeader('Authorization', "Bearer {$userToken}")
            ->postJson('/api/v1/subscriptions/payment-requests', [
                'plan_code' => 'ww_starter_5',
                'payment_method' => 'instapay',
                'transfer_reference' => 'INSTA-WW-987654',
                'submitted_amount' => 300,
                'receipt' => $receipt,
            ]);

        $paymentRes->assertStatus(201);
        $paymentRequestId = $paymentRes->json('payment_request.id');

        // 4. المشرف العام يعتمد السداد
        \Laravel\Sanctum\Sanctum::actingAs($this->platformAdmin);
        $approveRes = $this->postJson("/api/v1/platform-admin/subscription-requests/{$paymentRequestId}/approve");

        $approveRes->assertStatus(200)
            ->assertJsonPath('payment_request.status', 'approved');

        // 5. التحقق من تفعيل المستأجر والاشتراك بالكامل
        $tenant = Tenant::find($tenantId);
        $this->assertEquals('active', $tenant->status);
        $this->assertTrue($tenant->isPaid());
        $this->assertTrue($tenant->hasActiveAccess());

        $this->assertDatabaseHas('marketplace_requester_subscriptions', [
            'tenant_id' => $tenantId,
            'plan_code' => 'ww_starter_5',
            'status' => 'active',
            'allowed_rfq_count' => 5,
        ]);

        // 6. التحقق من تقرير الحالة my-status
        $user = User::where('email', 'hani@waslat.test')->first();
        \Laravel\Sanctum\Sanctum::actingAs($user);
        $statusRes = $this->getJson('/api/v1/subscriptions/my-status');

        $statusRes->assertStatus(200)
            ->assertJsonPath('tenant.status', 'active')
            ->assertJsonPath('tenant.is_paid', true)
            ->assertJsonPath('tenant.has_active_access', true)
            ->assertJsonPath('requester_subscription.status', 'active')
            ->assertJsonPath('requester_subscription.allowed_rfq_count', 5);
    }
}
