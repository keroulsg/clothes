<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\FactorySubscription;
use App\Models\GarmentModel;
use App\Models\SubscriptionPaymentRequest;
use App\Models\SubscriptionPlan;
use App\Models\SubscriptionPlanMeter;
use App\Models\Tenant;
use App\Models\User;
use App\Services\SubscriptionUsageService;
use Carbon\Carbon;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;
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

    public function test_legacy_unpaid_trial_tenant_is_blocked_from_erp_workspace(): void
    {
        // Simulates a legacy tenant (such as أم النور) registered under previous trial system
        $tenant = Tenant::create([
            'code' => 'LEGACY-TRIAL-01',
            'name' => 'مصنع تجريبي قديم غير معتمد',
            'subdomain' => 'legacy-trial',
            'status' => 'trial',
            'plan_tier' => 'starter',
            'settings' => [
                'subscription' => [
                    'status' => 'trial',
                    'is_paid' => false,
                    'trial_started_at' => now()->toIso8601String(),
                    'trial_ends_at' => now()->addDays(14)->toIso8601String(),
                ],
            ],
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'صاحب المصنع التجريبي',
            'email' => 'owner@legacy-trial.test',
            'password' => Hash::make('Password123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        Branch::create([
            'tenant_id' => $tenant->id,
            'code' => 'BR-LEG-01',
            'name' => 'الفرع التجريبي',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user, ['*']);

        // 1. Attempt to access ERP workspace routes without approved payment
        $response = $this->withHeaders([
            'X-Tenant' => $tenant->code,
        ])->getJson('/api/v1/branches');

        // Must be blocked with 402 and payment instructions
        $response->assertStatus(402);
        $response->assertJson([
            'error_code' => 'SUBSCRIPTION_PENDING_APPROVAL',
            'tenant_status' => 'trial',
            'is_paid' => false,
        ]);

        // 2. hasActiveAccess() must return false for unpaid trial
        $this->assertFalse($tenant->hasActiveAccess());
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

    public function test_full_payment_approval_lifecycle_and_tamper_protection(): void
    {
        Storage::fake('local');

        // 1. Unpaid registration: Tenant is created in pending_payment state
        $regResponse = $this->postJson('/api/v1/auth/register-company', [
            'company_name' => 'مصنع الأناقة المتطور',
            'owner_name' => 'محمد الأناقة',
            'email' => 'elanaka@test.com',
            'password' => 'Password123!',
            'password_confirmation' => 'Password123!',
            'plan_tier' => 'pro',
        ]);
        $regResponse->assertStatus(201);
        $tenantId = $regResponse->json('tenant.id');
        $tenantCode = $regResponse->json('tenant.code');
        $userToken = $regResponse->json('token');

        $tenant = Tenant::findOrFail($tenantId);
        $user = User::where('email', 'elanaka@test.com')->firstOrFail();

        // 2. Access to ERP workspace is immediately blocked with HTTP 402
        Sanctum::actingAs($user, ['*']);
        $preCheck = $this->withHeaders(['X-Tenant' => $tenantCode])->getJson('/api/v1/branches');
        $preCheck->assertStatus(402);
        $preCheck->assertJson(['error_code' => 'SUBSCRIPTION_PENDING_APPROVAL']);

        // 3. User submits payment request with receipt file and transfer reference
        $receiptFile = UploadedFile::fake()->create('instapay_proof.jpg', 300, 'image/jpeg');

        $submitResponse = $this->withHeaders(['X-Tenant' => $tenantCode])
            ->postJson('/api/v1/subscriptions/payment-requests', [
                'plan_code' => 'pro',
                'request_type' => 'initial',
                'payment_method' => 'instapay',
                'transfer_reference' => 'INSTA-TXN-99881122',
                'submitted_amount' => 3900,
                'receipt' => $receiptFile,
            ]);

        $submitResponse->assertStatus(201);
        $paymentRequestId = $submitResponse->json('payment_request.id');
        $this->assertNotEmpty($paymentRequestId);
        $this->assertEquals('pending', $submitResponse->json('payment_request.status'));

        // Verify tamper protection: Snapshot prices and plan data come strictly from DB, not client
        $proPlan = SubscriptionPlan::where('code', 'pro')->firstOrFail();
        $this->assertEquals((float) $proPlan->monthly_price, (float) $submitResponse->json('payment_request.expected_amount'));
        $this->assertEquals((float) $proPlan->monthly_price, (float) $submitResponse->json('payment_request.snapshot_price'));

        // 4. Receipt upload alone does NOT grant workspace access; remains 402 blocked
        $stillBlocked = $this->withHeaders(['X-Tenant' => $tenantCode])->getJson('/api/v1/branches');
        $stillBlocked->assertStatus(402);
        $stillBlocked->assertJson(['error_code' => 'SUBSCRIPTION_PENDING_APPROVAL']);

        // 5. Non-platform admin cannot approve the payment request (Forbidden 403)
        $unauthorizedApprove = $this->postJson("/api/v1/platform-admin/subscription-requests/{$paymentRequestId}/approve");
        $unauthorizedApprove->assertStatus(403);
        $unauthorizedApprove->assertJson(['error' => 'PlatformAdminOnly']);

        // 6. Platform Admin reviews and approves the payment request
        Sanctum::actingAs($this->platformAdmin, ['*']);
        $approveResponse = $this->postJson("/api/v1/platform-admin/subscription-requests/{$paymentRequestId}/approve");
        $approveResponse->assertStatus(200);
        $approveResponse->assertJson([
            'message' => 'تم اعتماد السداد وتفعيل الباقة بنجاح.',
            'payment_request' => [
                'status' => 'approved',
                'reviewed_by' => $this->platformAdmin->id,
            ],
        ]);

        // 7. Verification: Tenant is now active, marked is_paid = true, and FactorySubscription exists
        $tenant->refresh();
        $this->assertEquals('active', $tenant->status);
        $this->assertEquals('pro', $tenant->plan_tier);
        $this->assertTrue($tenant->isPaid());
        $this->assertTrue($tenant->hasActiveAccess());

        $factorySub = FactorySubscription::where('tenant_id', $tenant->id)->first();
        $this->assertNotNull($factorySub);
        $this->assertEquals('active', $factorySub->status);
        $this->assertEquals($proPlan->id, $factorySub->plan_id);

        // 8. Idempotency: Calling approve a second time must return 400 AlreadyProcessed
        $secondApprove = $this->postJson("/api/v1/platform-admin/subscription-requests/{$paymentRequestId}/approve");
        $secondApprove->assertStatus(400);
        $secondApprove->assertJson(['error' => 'AlreadyProcessed']);

        // Verify no duplicate subscriptions created
        $this->assertEquals(1, FactorySubscription::where('tenant_id', $tenant->id)->count());

        // 9. AuditLog recorded for the approval action
        $auditLog = AuditLog::withoutGlobalScopes()
            ->where('auditable_type', SubscriptionPaymentRequest::class)
            ->where('auditable_id', $paymentRequestId)
            ->where('action', 'subscription_payment_approved')
            ->first();
        $this->assertNotNull($auditLog);
        $this->assertEquals($this->platformAdmin->id, $auditLog->user_id);
        $this->assertEquals('approved', $auditLog->new_values['status']);

        // 10. Workspace unlocked: Factory user can now access ERP endpoints
        Sanctum::actingAs($user, ['*']);
        $unlockedCheck = $this->withHeaders(['X-Tenant' => $tenantCode])->getJson('/api/v1/branches');
        $unlockedCheck->assertStatus(200);
    }

    public function test_payment_rejection_lifecycle_and_resubmission(): void
    {
        Storage::fake('local');

        $tenant = Tenant::create([
            'code' => 'REJECT-TEST-01',
            'name' => 'مصنع طلب السداد المرفوض',
            'subdomain' => 'reject-test',
            'status' => 'pending_payment',
            'plan_tier' => 'starter',
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مالك المصنع التجريبي',
            'email' => 'owner@reject-test.com',
            'password' => Hash::make('Password123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        Sanctum::actingAs($user, ['*']);

        // 1. Submit initial payment request
        $receipt1 = UploadedFile::fake()->create('bad_receipt.png', 100, 'image/png');
        $submitResp = $this->withHeaders(['X-Tenant' => $tenant->code])
            ->postJson('/api/v1/subscriptions/payment-requests', [
                'plan_code' => 'starter',
                'payment_method' => 'instapay',
                'transfer_reference' => 'FAKE-REF-000',
                'submitted_amount' => 490,
                'receipt' => $receipt1,
            ]);
        $submitResp->assertStatus(201);
        $reqId = $submitResp->json('payment_request.id');

        // 2. Admin attempts rejection without reason -> 422
        Sanctum::actingAs($this->platformAdmin, ['*']);
        $emptyReject = $this->postJson("/api/v1/platform-admin/subscription-requests/{$reqId}/reject", []);
        $emptyReject->assertStatus(422);

        $shortReject = $this->postJson("/api/v1/platform-admin/subscription-requests/{$reqId}/reject", [
            'rejection_reason' => 'لا',
        ]);
        $shortReject->assertStatus(422);

        // 3. Admin rejects with valid reason
        $rejectResp = $this->postJson("/api/v1/platform-admin/subscription-requests/{$reqId}/reject", [
            'rejection_reason' => 'رقم الحوالة غير موجود في كشف الحساب البنكي',
        ]);
        $rejectResp->assertStatus(200);
        $this->assertEquals('rejected', $rejectResp->json('payment_request.status'));

        // Idempotency: Rejecting already rejected request returns 400 AlreadyProcessed
        $secondReject = $this->postJson("/api/v1/platform-admin/subscription-requests/{$reqId}/reject", [
            'rejection_reason' => 'محاولة رفض مكررة',
        ]);
        $secondReject->assertStatus(400);
        $secondReject->assertJson(['error' => 'AlreadyProcessed']);

        // Verify tenant workspace is still locked
        Sanctum::actingAs($user, ['*']);
        $stillBlocked = $this->withHeaders(['X-Tenant' => $tenant->code])->getJson('/api/v1/branches');
        $stillBlocked->assertStatus(402);

        // AuditLog recorded for rejection
        $audit = AuditLog::withoutGlobalScopes()
            ->where('auditable_type', SubscriptionPaymentRequest::class)
            ->where('auditable_id', $reqId)
            ->where('action', 'subscription_payment_rejected')
            ->first();
        $this->assertNotNull($audit);
        $this->assertEquals('rejected', $audit->new_values['status']);

        // 4. Resubmission: Tenant submits new payment request with valid receipt
        $receipt2 = UploadedFile::fake()->create('correct_receipt.jpg', 250, 'image/jpeg');
        $resubmitResp = $this->withHeaders(['X-Tenant' => $tenant->code])
            ->postJson('/api/v1/subscriptions/payment-requests', [
                'plan_code' => 'starter',
                'payment_method' => 'instapay',
                'transfer_reference' => 'VALID-REF-112233',
                'submitted_amount' => 490,
                'receipt' => $receipt2,
            ]);
        $resubmitResp->assertStatus(201);
        $this->assertEquals('pending', $resubmitResp->json('payment_request.status'));
    }

    public function test_password_recovery_token_expiration_and_security(): void
    {
        $tenant = Tenant::create([
            'code' => 'PASS-SEC-01',
            'name' => 'مصنع أمان كلمات المرور',
            'subdomain' => 'pass-sec',
            'status' => 'active',
            'plan_tier' => 'starter',
        ]);

        $user = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مستخدم الحماية',
            'email' => 'security.user@test.com',
            'password' => Hash::make('StrongInitialPass1!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        // 1. Request for non-existent email returns generic success (prevents user enumeration)
        $nonExistentResp = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'doesnotexist@nowhere.com',
        ]);
        $nonExistentResp->assertStatus(200);
        $this->assertEquals('sent', $nonExistentResp->json('status'));
        $this->assertArrayNotHasKey('debug_token', $nonExistentResp->json());

        // 2. Request for existing email returns token in testing environment
        $realResp = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'security.user@test.com',
        ]);
        $realResp->assertStatus(200);
        $token = $realResp->json('debug_token');
        $this->assertNotEmpty($token);

        // 3. Expired token (created > 60 minutes ago) is rejected
        DB::table('password_reset_tokens')
            ->where('email', 'security.user@test.com')
            ->update(['created_at' => Carbon::now()->subMinutes(65)]);

        $expiredReset = $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'security.user@test.com',
            'token' => $token,
            'password' => 'BrandNewPass2026!',
            'password_confirmation' => 'BrandNewPass2026!',
        ]);
        $expiredReset->assertStatus(422);
        $expiredReset->assertJson(['error' => 'ExpiredResetToken']);

        // 4. Invalid token is rejected
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => 'security.user@test.com'],
            ['token' => Hash::make('legit-token'), 'created_at' => Carbon::now()]
        );

        $invalidReset = $this->postJson('/api/v1/auth/reset-password', [
            'email' => 'security.user@test.com',
            'token' => 'completely-wrong-token-value',
            'password' => 'BrandNewPass2026!',
            'password_confirmation' => 'BrandNewPass2026!',
        ]);
        $invalidReset->assertStatus(422);
        $invalidReset->assertJson(['error' => 'InvalidResetToken']);
    }
}
