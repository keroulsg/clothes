<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\FactorySubscription;
use App\Models\GarmentModel;
use App\Models\SubscriptionPlan;
use App\Models\SubscriptionPlanMeter;
use App\Models\Tenant;
use App\Models\User;
use App\Services\SubscriptionUsageService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SubscriptionCommercialGatingTest extends TestCase
{
    use RefreshDatabase;

    private SubscriptionUsageService $usageService;
    private Tenant $platformTenant;
    private User $platformAdmin;

    protected function setUp(): void
    {
        parent::setUp();

        $this->usageService = app(SubscriptionUsageService::class);
        $this->usageService->seedDefaultPlans();

        config(['services.platform.admin_activation_key' => 'test_platform_admin_super_secret_activation_key_32_chars']);

        $this->platformTenant = Tenant::create([
            'code' => 'PLATFORM-ADMIN',
            'name' => 'GarmentOS Platform Admin',
            'subdomain' => 'admin-platform',
            'status' => 'active',
            'plan_tier' => 'enterprise',
        ]);

        $this->platformAdmin = User::create([
            'tenant_id' => $this->platformTenant->id,
            'name' => 'Super Administrator',
            'email' => 'admin@garmentos.test',
            'password' => Hash::make('AdminPass123!'),
            'role' => 'platform_admin',
            'is_active' => true,
        ]);
    }

    public function test_registration_creates_pending_payment_status_without_active_workspace_access(): void
    {
        $response = $this->postJson('/api/v1/auth/register-company', [
            'company_name' => 'مصنع النور الحديث للملابس',
            'owner_name' => 'أحمد النور',
            'email' => 'alnoor@test-factory.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'plan_tier' => 'professional',
        ]);

        $response->assertStatus(201);
        $data = $response->json();

        $this->assertEquals('pending_payment', $data['tenant']['status']);
        $this->assertFalse($data['tenant']['has_active_access']);
        $this->assertArrayHasKey('payment_instructions', $data);
        $this->assertEquals('garmentos@instapay', $data['payment_instructions']['instapay_address']);
        $this->assertNotEmpty($data['payment_instructions']['account_number']);

        $tenant = Tenant::where('email', 'alnoor@test-factory.com')
            ->orWhere('id', $data['tenant']['id'])
            ->first();

        $this->assertNotNull($tenant);
        $this->assertEquals('pending_payment', $tenant->status);
        $this->assertFalse($tenant->hasActiveAccess());
    }

    public function test_pending_payment_tenant_is_blocked_from_erp_routes_with_402(): void
    {
        $tenant = Tenant::create([
            'code' => 'TEST-PENDING-01',
            'name' => 'مصنع قيد الانتظار',
            'subdomain' => 'pending-factory',
            'status' => 'pending_payment',
            'plan_tier' => 'professional',
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مالك المصنع المعلق',
            'email' => 'owner@pending-factory.test',
            'password' => Hash::make('Password123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        Branch::create([
            'tenant_id' => $tenant->id,
            'code' => 'BR-01',
            'name' => 'الفرع الرئيسي',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user, ['*']);

        $response = $this->withHeaders([
            'X-Tenant' => $tenant->code,
        ])->getJson('/api/v1/branches');

        $response->assertStatus(402);
        $response->assertJson([
            'error_code' => 'SUBSCRIPTION_PENDING_APPROVAL',
            'tenant_status' => 'pending_payment',
        ]);
        $response->assertJsonStructure([
            'message',
            'payment_instructions' => [
                'instapay_address',
                'bank_name',
                'account_number',
            ],
        ]);
    }

    public function test_pending_review_tenant_is_blocked_from_erp_routes_with_402(): void
    {
        $tenant = Tenant::create([
            'code' => 'TEST-REVIEW-01',
            'name' => 'مصنع قيد مراجعة الإيصال',
            'subdomain' => 'review-factory',
            'status' => 'pending_review',
            'plan_tier' => 'starter',
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'صاحب المصنع',
            'email' => 'owner@review-factory.test',
            'password' => Hash::make('Password123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        Branch::create([
            'tenant_id' => $tenant->id,
            'code' => 'BR-REV-01',
            'name' => 'الفرع الرئيسي',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user, ['*']);

        $response = $this->withHeaders([
            'X-Tenant' => $tenant->code,
        ])->getJson('/api/v1/branches');

        $response->assertStatus(402);
        $response->assertJson([
            'error_code' => 'SUBSCRIPTION_PENDING_APPROVAL',
            'tenant_status' => 'pending_review',
        ]);
    }

    public function test_super_admin_manual_activation_unlocks_workspace(): void
    {
        $tenant = Tenant::create([
            'code' => 'TEST-UNLOCK-01',
            'name' => 'مصنع المراد تفعيله',
            'subdomain' => 'unlock-factory',
            'status' => 'pending_payment',
            'plan_tier' => 'professional',
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'صاحب المصنع المراد تفعيله',
            'email' => 'owner@unlock-factory.test',
            'password' => Hash::make('Password123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        Branch::create([
            'tenant_id' => $tenant->id,
            'code' => 'BR-UNLOCK-01',
            'name' => 'فرع التفعيل',
            'is_active' => true,
        ]);

        // 1. Verify blocked prior to activation
        Sanctum::actingAs($user, ['*']);
        $preResponse = $this->withHeaders(['X-Tenant' => $tenant->code])->getJson('/api/v1/branches');
        $preResponse->assertStatus(402);

        // 2. Super Admin activates subscription
        Sanctum::actingAs($this->platformAdmin, ['*']);
        $authCode = 'test_platform_admin_super_secret_activation_key_32_chars';

        $activateResponse = $this->withHeaders(['X-Tenant' => $this->platformTenant->code])
            ->postJson("/api/v1/platform-admin/tenants/{$tenant->id}/activate-subscription", [
                'authorization_code' => $authCode,
                'authorized_by' => 'Super Administrator Eng',
                'plan_tier' => 'professional',
                'reason' => 'سداد InstaPay يدوي معتمد من المالك',
            ]);

        $activateResponse->assertStatus(200);
        $this->assertEquals('active', $activateResponse->json('tenant.status'));

        // 3. Verify tenant is now active in database
        $tenant->refresh();
        $this->assertEquals('active', $tenant->status);
        $this->assertTrue($tenant->hasActiveAccess());

        // 4. Factory user can now access ERP routes
        Sanctum::actingAs($user, ['*']);
        $postResponse = $this->withHeaders(['X-Tenant' => $tenant->code])->getJson('/api/v1/branches');
        $postResponse->assertStatus(200);
    }

    public function test_password_reset_flow_generates_token_and_resets_password(): void
    {
        $tenant = Tenant::create([
            'code' => 'PASS-RESET-01',
            'name' => 'مصنع اختبار كلمة المرور',
            'subdomain' => 'pass-reset',
            'status' => 'active',
            'plan_tier' => 'starter',
            'settings' => [
                'subscription' => [
                    'is_paid' => true,
                    'status' => 'active',
                ],
            ],
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مستخدم استعادة المرور',
            'email' => 'user.reset@test.com',
            'password' => Hash::make('OldPassword123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        // 1. Request password reset
        $forgotResponse = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'user.reset@test.com',
        ]);

        $forgotResponse->assertStatus(200);
        $this->assertEquals('sent', $forgotResponse->json('status'));
        $plainToken = $forgotResponse->json('debug_token');
        $this->assertNotEmpty($plainToken);

        // Retrieve hash from database
        $tokenRecord = DB::table('password_reset_tokens')->where('email', 'user.reset@test.com')->first();
        $this->assertNotNull($tokenRecord);
        $this->assertTrue(Hash::check($plainToken, $tokenRecord->token));

        // 2. Reset password using token
        $resetResponse = $this->postJson('/api/v1/auth/reset-password', [
            'token' => $plainToken,
            'email' => 'user.reset@test.com',
            'password' => 'NewSecurePass2026!',
            'password_confirmation' => 'NewSecurePass2026!',
        ]);

        $resetResponse->assertStatus(200);
        $this->assertEquals('success', $resetResponse->json('status'));

        // 3. Token must be removed (single-use)
        $this->assertDatabaseMissing('password_reset_tokens', [
            'email' => 'user.reset@test.com',
        ]);

        // 4. Login with old password fails
        $oldLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'user.reset@test.com',
            'password' => 'OldPassword123!',
        ]);
        $this->assertNotEquals(200, $oldLogin->status());

        // 5. Login with new password succeeds
        $newLogin = $this->postJson('/api/v1/auth/login', [
            'email' => 'user.reset@test.com',
            'password' => 'NewSecurePass2026!',
        ]);
        $newLogin->assertStatus(200);
        $this->assertEquals('user.reset@test.com', $newLogin->json('user.email'));
    }

    public function test_resource_meter_quota_enforcement_blocks_creation_at_limit(): void
    {
        $tenant = Tenant::create([
            'code' => 'QUOTA-TEST-01',
            'name' => 'مصنع قيود الحصص',
            'subdomain' => 'quota-test',
            'status' => 'active',
            'plan_tier' => 'starter',
            'settings' => [
                'subscription' => [
                    'is_paid' => true,
                    'status' => 'active',
                    'expires_at' => now()->addYear()->toIso8601String(),
                ],
            ],
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مدير مصنع الحصص',
            'email' => 'manager@quota-test.com',
            'password' => Hash::make('Password123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        // Seed subscription on starter plan with limit of 3 garment models
        $this->usageService->upgradeSubscription($tenant->id, 'starter');

        $starterPlan = SubscriptionPlan::where('code', 'starter')->firstOrFail();

        // Override garment_models meter limit to 3 for deterministic test
        SubscriptionPlanMeter::where('plan_id', $starterPlan->id)
            ->where('meter_key', 'garment_models')
            ->update(['quota_limit' => 3]);

        Sanctum::actingAs($user, ['*']);

        // Create 3 models (allowed)
        for ($i = 1; $i <= 3; $i++) {
            $resp = $this->withHeaders(['X-Tenant' => $tenant->code])
                ->postJson('/api/v1/products', [
                    'code' => "MOD-00{$i}",
                    'name' => "موديل تجريبي {$i}",
                    'category' => 'men',
                    'season' => 'summer',
                    'type' => 'manufactured',
                    'selling_price' => 250,
                ]);
            $resp->assertStatus(201);
        }

        // Attempt to create 4th model (must be blocked by quota middleware)
        $blockedResp = $this->withHeaders(['X-Tenant' => $tenant->code])
            ->postJson('/api/v1/products', [
                'code' => 'MOD-004',
                'name' => 'موديل زائد عن الحد',
                'category' => 'men',
                'season' => 'summer',
                'type' => 'manufactured',
                'selling_price' => 250,
            ]);

        $blockedResp->assertStatus(403);
        $blockedResp->assertJson([
            'error' => 'QUOTA_EXCEEDED',
        ]);
        $this->assertEquals('garment_models', $blockedResp->json('meter.key'));
    }
}
