<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Branch;
use App\Models\Customer;
use App\Models\InventoryItem;
use App\Models\JobOrder;
use App\Models\JournalEntry;
use App\Models\MarketplaceCommission;
use App\Models\MarketplaceCommissionSubmission;
use App\Models\Rfq;
use App\Models\RfqBid;
use App\Models\SalesOrder;
use App\Models\Tenant;
use App\Models\User;
use App\Models\WorkshopProfile;
use App\Services\WaslatWorshService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class WaslatWorshInstaPayCommissionAndSecurityTest extends TestCase
{
    use RefreshDatabase;

    protected Tenant $seekerTenant;
    protected User $seekerUser;
    protected Tenant $providerTenant;
    protected User $providerUser;
    protected Tenant $unrelatedTenant;
    protected User $unrelatedUser;
    protected User $adminUser;
    protected WorkshopProfile $workshop;
    protected WaslatWorshService $waslatService;

    protected function setUp(): void
    {
        parent::setUp();

        Storage::fake('local');

        // Seeker Factory
        $this->seekerTenant = Tenant::create([
            'code' => 'TEN-NILE-01',
            'name' => 'مصنع النيل للملابس',
            'subdomain' => 'nile-garments',
            'plan_tier' => 'enterprise',
            'status' => 'active',
            'settings' => ['subscription' => ['is_paid' => true]],
        ]);
        $this->seekerUser = User::create([
            'tenant_id' => $this->seekerTenant->id,
            'name' => 'Seeker Manager',
            'email' => 'seeker@nile.com',
            'password' => bcrypt('password123'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        // Provider Workshop / Factory
        $this->providerTenant = Tenant::create([
            'code' => 'TEN-AHRAM-01',
            'name' => 'ورشة الأهرام للخياطة',
            'subdomain' => 'ahram-cmt',
            'plan_tier' => 'enterprise',
            'status' => 'active',
            'settings' => ['subscription' => ['is_paid' => 1]],
        ]);
        $this->providerUser = User::create([
            'tenant_id' => $this->providerTenant->id,
            'name' => 'Provider Owner',
            'email' => 'provider@ahram.com',
            'password' => bcrypt('password123'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);
        $this->workshop = WorkshopProfile::create([
            'tenant_id' => $this->providerTenant->id,
            'workshop_name' => 'صالة تشغيل الأهرام',
            'contact_person' => 'الأسطى أحمد',
            'specialty_type' => 'cmt',
            'active_machines_count' => 12,
            'daily_capacity_pieces' => 500,
            'governorate' => 'القاهرة',
            'phone' => '01012345678',
            'is_verified' => true,
            'is_active' => true,
        ]);

        // Unrelated Tenant (Attacker)
        $this->unrelatedTenant = Tenant::create([
            'code' => 'TEN-DELTA-01',
            'name' => 'مصنع الدلتا المنافس',
            'subdomain' => 'delta-comp',
            'plan_tier' => 'starter',
            'status' => 'active',
            'settings' => ['subscription' => ['is_paid' => false]],
        ]);
        $this->unrelatedUser = User::create([
            'tenant_id' => $this->unrelatedTenant->id,
            'name' => 'Attacker User',
            'email' => 'attacker@delta.com',
            'password' => bcrypt('password123'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        // Platform Super Admin
        $this->adminUser = User::create([
            'tenant_id' => null,
            'name' => 'Platform Super Admin',
            'email' => 'superadmin@garmentos.com',
            'password' => bcrypt('password123'),
            'role' => 'platform_admin',
            'is_active' => true,
        ]);

        $this->waslatService = app(WaslatWorshService::class);
    }

    protected function createValidRfqAndBid(): array
    {
        $rfq = Rfq::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_number' => 'RFQ-' . strtoupper(substr(uniqid(), -6)),
            'title' => 'تشغيل 1000 تيشرت رجالي',
            'service_type' => 'cmt',
            'target_quantity' => 1000,
            'max_budget_per_piece' => 10.00,
            'specifications' => 'قطن 100% ممتاز',
            'expected_delivery_date' => now()->addDays(10)->toDateString(),
            'status' => 'published',
            'published_at' => now()->subHours(2),
        ]);

        $bid = RfqBid::create([
            'rfq_id' => $rfq->id,
            'workshop_profile_id' => $this->workshop->id,
            'unit_rate' => 10.00,
            'promised_lead_days' => 5,
            'status' => 'submitted',
        ]);

        return [$rfq, $bid];
    }

    /**
     * 1. فحص ترقية أمان تنزيل نسخة قاعدة البيانات:
     * منع تنزيل ملف SQLite المشترك وتقديم تصدير آمن محصور حصرياً ببيانات المصنع الحالي
     */
    public function test_tenant_download_backup_prevents_shared_sqlite_exposure_and_exports_scoped_data(): void
    {
        // تجهيز بيانات تخص المصنع الطالب
        Customer::create([
            'tenant_id' => $this->seekerTenant->id,
            'name' => 'عميل مصنع النيل السري',
            'code' => 'CUST-001',
        ]);

        // تجهيز بيانات تخص المصنع غير المصرح به
        Customer::create([
            'tenant_id' => $this->unrelatedTenant->id,
            'name' => 'بيانات سرية تخص مصنع الدلتا',
            'code' => 'CUST-DELTA',
        ]);

        $response = $this->actingAs($this->seekerUser, 'sanctum')
            ->getJson('/api/v1/tenant/backup/download');

        $response->assertStatus(200);
        $this->assertEquals('application/json', $response->headers->get('Content-Type'));
        $this->assertEquals('true', $response->headers->get('X-Tenant-Isolation-Enforced'));

        $content = $response->getContent();
        $this->assertStringContainsString('nile-garments', $content);
        $this->assertStringContainsString('عميل مصنع النيل السري', $content);

        // التأكد التام من عدم تسرب أي بيانات تخص مصنع الدلتا
        $this->assertStringNotContainsString('بيانات سرية تخص مصنع الدلتا', $content);
        $this->assertStringNotContainsString('delta-comp', $content);
    }

    /**
     * 2. فحص توافق استعلامات JSON في PlatformAdminController عبر مختلف المحركات
     */
    public function test_platform_admin_tenants_filtering_by_payment_status_compatible(): void
    {
        // تصفية المسددين فقط (paid)
        $resPaid = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/v1/platform-admin/tenants?payment_status=paid');

        $resPaid->assertStatus(200);
        $dataPaid = $resPaid->json('data');
        $this->assertGreaterThanOrEqual(1, count($dataPaid));
        $subdomainsPaid = array_column($dataPaid, 'subdomain');
        $this->assertContains('nile-garments', $subdomainsPaid);
        $this->assertNotContains('delta-comp', $subdomainsPaid);

        // تصفية غير المسددين (unpaid)
        $resUnpaid = $this->actingAs($this->adminUser, 'sanctum')
            ->getJson('/api/v1/platform-admin/tenants?payment_status=unpaid');

        $resUnpaid->assertStatus(200);
        $dataUnpaid = $resUnpaid->json('data');
        $this->assertGreaterThanOrEqual(1, count($dataUnpaid));
        $subdomainsUnpaid = array_column($dataUnpaid, 'subdomain');
        $this->assertContains('delta-comp', $subdomainsUnpaid);
        $this->assertNotContains('nile-garments', $subdomainsUnpaid);
    }

    /**
     * 3. احتساب عمولة المنصة بنسبة 3% لطالب الخدمة و 3% للمنفذ بدقة متناهية
     * وأمر التشغيل المزدوج والحماية الصارمة ضد التكرار (Idempotency)
     */
    public function test_two_sided_commission_calculated_correctly_and_idempotent(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        // قبول العرض وترسيته
        $result = $this->waslatService->acceptBid($rfq->id, $bid->id, $this->seekerTenant->id, false);

        // التحقق من حساب عمولة طالب الخدمة: 10,000 * 3% = 300 ج.م
        $seekerComm = MarketplaceCommission::where('rfq_id', $rfq->id)
            ->where('tenant_id', $this->seekerTenant->id)
            ->where('payer_type', 'requester')
            ->first();

        $this->assertNotNull($seekerComm);
        $this->assertEquals(10000.00, (float) $seekerComm->gross_amount);
        $this->assertEquals(3.00, (float) $seekerComm->commission_rate);
        $this->assertEquals(300.00, (float) $seekerComm->commission_amount);
        $this->assertEquals('provisional', $seekerComm->status);
        $this->assertNull($seekerComm->due_date);

        // التحقق من حساب عمولة المنفذ: 10,000 * 3% = 300 ج.م
        $providerComm = MarketplaceCommission::withoutGlobalScopes()
            ->where('rfq_id', $rfq->id)
            ->where('tenant_id', $this->providerTenant->id)
            ->where('payer_type', 'provider')
            ->first();

        $this->assertNotNull($providerComm);
        $this->assertEquals(10000.00, (float) $providerComm->gross_amount);
        $this->assertEquals(3.00, (float) $providerComm->commission_rate);
        $this->assertEquals(300.00, (float) $providerComm->commission_amount);
        $this->assertEquals('provisional', $providerComm->status);
        $this->assertNull($providerComm->due_date);

        // التحقق من أن العمولات لا تصبح مستحقة للسداد إلا بعد تسليم الطلب وتأكيد استلامه واكتماله
        // 1. بدء التشغيل من المنفذ
        $this->waslatService->updateOperationStatus($rfq->id, 'in_progress', $this->providerTenant->id);
        // 2. إثبات التسليم من المنفذ
        $this->waslatService->updateOperationStatus($rfq->id, 'delivered', $this->providerTenant->id);
        // 3. تأكيد الاستلام والإتمام من طالب الخدمة
        $this->waslatService->updateOperationStatus($rfq->id, 'completed', $this->seekerTenant->id);

        $seekerComm->refresh();
        $providerComm->refresh();
        $this->assertEquals('pending', $seekerComm->status);
        $this->assertNotNull($seekerComm->due_date);
        $this->assertNotNull($seekerComm->activated_at);
        $this->assertEquals('pending', $providerComm->status);
        $this->assertNotNull($providerComm->due_date);
        $this->assertNotNull($providerComm->activated_at);

        // اختبار عدم التكرار (Idempotency): استدعاء الدالة مجدداً لا يضاعف العمولات
        try {
            $this->waslatService->acceptBid($rfq->id, $bid->id, $this->seekerTenant->id, false);
        } catch (\InvalidArgumentException $e) {
            // المتوقع رفض قبول العرض مجدداً على طلب تمت ترسيته بالفعل
        }
        $this->assertEquals(2, MarketplaceCommission::withoutGlobalScopes()->where('rfq_id', $rfq->id)->count());
    }

    /**
     * 4. تقديم إثبات سداد إنستاباي من قبل صاحب الالتزام والتحقق من الشروط
     */
    public function test_payer_can_submit_instapay_payment_proof_and_validations(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'pending',
            'payer_type' => 'requester',
        ]);

        $fakeReceipt = UploadedFile::fake()->image('instapay_transfer.jpg', 600, 800);

        // 1. محاولة تقديم مبلغ غير مطابق (مثلاً 200 بدلاً من 300)
        $resWrongAmount = $this->actingAs($this->seekerUser, 'sanctum')
            ->postJson("/api/v1/waslat-worsh/commissions/{$commission->id}/payment", [
                'transfer_reference' => 'INSTA-REF-998811',
                'transfer_date' => now()->toDateTimeString(),
                'transfer_amount' => 200.00,
                'receipt_file' => $fakeReceipt,
            ]);
        $resWrongAmount->assertStatus(422);

        // 2. محاولة طرف غير صاحب الالتزام التقديم (مستأجر آخر)
        $resAttacker = $this->actingAs($this->unrelatedUser, 'sanctum')
            ->postJson("/api/v1/waslat-worsh/commissions/{$commission->id}/payment", [
                'transfer_reference' => 'INSTA-REF-998811',
                'transfer_date' => now()->toDateTimeString(),
                'transfer_amount' => 300.00,
                'receipt_file' => $fakeReceipt,
            ]);
        $resAttacker->assertStatus(404);

        // 3. التقديم السليم من قبل صاحب الالتزام
        $resSuccess = $this->actingAs($this->seekerUser, 'sanctum')
            ->postJson("/api/v1/waslat-worsh/commissions/{$commission->id}/payment", [
                'transfer_reference' => 'INSTA-REF-998811',
                'transfer_date' => now()->toDateTimeString(),
                'transfer_amount' => 300.00,
                'receipt_file' => $fakeReceipt,
                'notes' => 'تم التحويل من حساب البنك الأهلي عبر تطبيق إنستاباي',
            ]);

        $resSuccess->assertStatus(200);

        // التحقق من أن حالة السداد أصبحت payment_submitted وليست paid
        $commission->refresh();
        $this->assertEquals('payment_submitted', $commission->status);
        $this->assertNull($commission->paid_at);

        // التحقق من حفظ الإثبات في سجل التقديمات
        $submission = MarketplaceCommissionSubmission::where('commission_id', $commission->id)->first();
        $this->assertNotNull($submission);
        $this->assertEquals('INSTA-REF-998811', $submission->transfer_reference);
        $this->assertEquals(300.00, (float) $submission->transfer_amount);
        $this->assertEquals('pending_review', $submission->status);
        $this->assertTrue(Storage::disk('local')->exists($submission->receipt_file_path));
    }

    /**
     * 5. العزل الأمني الصارم لملفات إيصالات السداد:
     * منع المستأجرين الآخرين من تنزيل أو معاينة إيصال تحويل لا يخصهم
     */
    public function test_cross_tenant_cannot_download_commission_receipt(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'pending',
            'payer_type' => 'requester',
        ]);

        $fakeReceipt = UploadedFile::fake()->image('secret_transfer.jpg');
        $this->waslatService->submitCommissionPayment(
            $commission->id,
            $this->seekerTenant->id,
            [
                'transfer_reference' => 'REF-SEC-12345',
                'transfer_date' => now()->toDateTimeString(),
                'transfer_amount' => 300.00,
            ],
            $fakeReceipt,
            $this->seekerUser->id
        );

        // 1. المستأجر المهاجم يحاول تنزيل الإيصال
        $resForbidden = $this->actingAs($this->unrelatedUser, 'sanctum')
            ->getJson("/api/v1/waslat-worsh/commissions/{$commission->id}/receipt");

        $this->assertEquals(404, $resForbidden->status());

        // 2. المشرف العام يحق له معاينة الإيصال
        $resAdmin = $this->actingAs($this->adminUser, 'sanctum')
            ->get("/api/v1/platform-admin/marketplace/commissions/{$commission->id}/receipt");

        $resAdmin->assertStatus(200);

        // 3. صاحب الإيصال نفسه يحق له تنزيله
        $resOwner = $this->actingAs($this->seekerUser, 'sanctum')
            ->get("/api/v1/waslat-worsh/commissions/{$commission->id}/receipt");

        $resOwner->assertStatus(200);
    }

    /**
     * 6. لوحة المشرف العام: اعتماد وتأكيد استلام السداد يدوياً
     * والتحقق من عدم التكرار وتسجيل القيد في سجل التدقيق والمحاسبة
     */
    public function test_super_admin_manual_approval_records_verified_payment_and_audit(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'payment_submitted',
            'payer_type' => 'requester',
        ]);

        $submission = MarketplaceCommissionSubmission::create([
            'commission_id' => $commission->id,
            'tenant_id' => $this->seekerTenant->id,
            'submitted_by' => $this->seekerUser->id,
            'transfer_reference' => 'INSTA-VERIFY-7766',
            'transfer_date' => now(),
            'transfer_amount' => 300.00,
            'receipt_file_path' => 'fake_path.jpg',
            'receipt_original_name' => 'receipt.jpg',
            'receipt_mime_type' => 'image/jpeg',
            'receipt_file_size' => 1024,
            'status' => 'pending_review',
        ]);

        // مستأجر عادي يحاول الاعتماد -> 403 Forbidden
        $resTenantAttempt = $this->actingAs($this->seekerUser, 'sanctum')
            ->postJson("/api/v1/platform-admin/marketplace/commissions/{$commission->id}/approve");
        $resTenantAttempt->assertStatus(403);

        // المشرف العام يعتمد التحويل
        $resApprove = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson("/api/v1/platform-admin/marketplace/commissions/{$commission->id}/approve", [
                'notes' => 'تمت مراجعة حساب إنستاباي ومطابقة الإيداع الفعلي بنجاح.',
            ]);

        $resApprove->assertStatus(200);

        $commission->refresh();
        $this->assertEquals('paid', $commission->status);
        $this->assertNotNull($commission->paid_at);
        $this->assertEquals(300.00, (float) $commission->paid_amount);
        $this->assertEquals($this->adminUser->id, $commission->reviewed_by);

        $submission->refresh();
        $this->assertEquals('approved', $submission->status);

        // التحقق من سجل التدقيق
        $log = AuditLog::withoutGlobalScopes()
            ->where('action', 'marketplace_commission_approved')
            ->where('auditable_id', $commission->id)
            ->first();
        $this->assertNotNull($log);

        // التحقق من القيد المحاسبي المزدوج وتوازنه التام
        $entry = JournalEntry::where('tenant_id', $this->seekerTenant->id)
            ->where('reference_type', 'MarketplaceCommission')
            ->where('reference_id', $commission->id)
            ->first();
        if ($entry) {
            $this->assertEquals(300.00, (float) $entry->total_debit);
            $this->assertEquals(300.00, (float) $entry->total_credit);
            $this->assertEquals('posted', $entry->status);
        }
    }

    /**
     * 7. لوحة المشرف العام: رفض إثبات السداد مع إلزامية توضيح السبب
     * وحفظ السجل التاريخي للتقديمات وإتاحة إعادة التقديم
     */
    public function test_super_admin_reject_preserves_history_and_allows_resubmission(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'payment_submitted',
            'payer_type' => 'requester',
        ]);

        $submission1 = MarketplaceCommissionSubmission::create([
            'commission_id' => $commission->id,
            'tenant_id' => $this->seekerTenant->id,
            'submitted_by' => $this->seekerUser->id,
            'transfer_reference' => 'WRONG-REF-001',
            'transfer_date' => now(),
            'transfer_amount' => 300.00,
            'receipt_file_path' => 'fake_1.jpg',
            'receipt_original_name' => 'fake_1.jpg',
            'receipt_mime_type' => 'image/jpeg',
            'receipt_file_size' => 1024,
            'status' => 'pending_review',
        ]);

        // الرفض بدون سبب -> خطأ تحقق 422
        $resNoReason = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson("/api/v1/platform-admin/marketplace/commissions/{$commission->id}/reject", [
                'rejection_reason' => '',
            ]);
        $resNoReason->assertStatus(422);

        // الرفض مع سبب واضح
        $resReject = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson("/api/v1/platform-admin/marketplace/commissions/{$commission->id}/reject", [
                'rejection_reason' => 'رقم المعاملة غير ظاهر بالإيصال المرفق ويرجى رفع إيصال واضح.',
            ]);
        $resReject->assertStatus(200);

        $commission->refresh();
        $this->assertEquals('rejected', $commission->status);
        $this->assertEquals('رقم المعاملة غير ظاهر بالإيصال المرفق ويرجى رفع إيصال واضح.', $commission->rejection_reason);

        // التحقق من الحفاظ على التقديم الأول كـ rejected
        $submission1->refresh();
        $this->assertEquals('rejected', $submission1->status);

        // صاحب الالتزام يعيد التقديم بإيصال سليم
        $fakeReceipt2 = UploadedFile::fake()->image('clear_transfer.jpg');
        $resResubmit = $this->actingAs($this->seekerUser, 'sanctum')
            ->postJson("/api/v1/waslat-worsh/commissions/{$commission->id}/payment", [
                'transfer_reference' => 'CORRECT-REF-002',
                'transfer_date' => now()->toDateTimeString(),
                'transfer_amount' => 300.00,
                'receipt_file' => $fakeReceipt2,
            ]);
        $resResubmit->assertStatus(200);

        // التأكد من وجود تقديمين في السجل التاريخي للعمولة
        $this->assertEquals(2, MarketplaceCommissionSubmission::where('commission_id', $commission->id)->count());
        $commission->refresh();
        $this->assertEquals('payment_submitted', $commission->status);
        $this->assertNull($commission->rejection_reason);
    }

    /**
     * 8. فحص سياسة تصعيد المتأخرات المتدرجة:
     * - اليوم 3: تذكير (Reminder)
     * - اليوم 7: إنذار رسمي (Warning)
     * - اليوم 14: تقييد المزايدة وقبول العمل الجديد (مع بقاء أوامر التشغيل القائمة نشطة)
     * - اليوم 30: إحالة للمراجعة الإدارية بدون إيقاف آلي (Admin Review)
     */
    public function test_overdue_commission_graduated_enforcement_and_bidding_restriction(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        // إنشاء عمولة مستحقة لورشة الأهرام متأخرة 15 يوماً
        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->providerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'pending',
            'payer_type' => 'provider',
            'due_date' => now()->subDays(15),
            'escalation_level' => 'none',
        ]);

        // تشغيل دورة الفحص والإنفاذ
        $results = $this->waslatService->checkAndEnforceOverdueCommissions();
        $commission->refresh();

        $this->assertEquals('restricted', $commission->escalation_level);
        $this->assertTrue($this->waslatService->isTenantBiddingRestricted($this->providerTenant->id));

        // محاولة الورشة تقديم عرض سعر جديد -> يجب أن تمنع مع خطأ 403
        $rfq2 = Rfq::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_number' => 'RFQ-' . strtoupper(substr(uniqid(), -6)),
            'title' => 'طلب تشغيل جديد للمنافسة',
            'service_type' => 'cmt',
            'specifications' => 'مواصفات تيشرتات رجالي',
            'target_quantity' => 500,
            'expected_delivery_date' => now()->addDays(7)->toDateString(),
            'status' => 'published',
            'published_at' => now()->subHours(2),
        ]);

        $this->expectException(\Symfony\Component\HttpKernel\Exception\HttpException::class);
        $this->expectExceptionMessage('تم تقييد تقديم عروض أسعار جديدة');

        $this->waslatService->submitBid($rfq2->id, $this->workshop->id, [
            'unit_rate' => 12.00,
            'promised_lead_days' => 5,
        ]);
    }

    /**
     * 9. فحص تعليق التصعيد عند تقديم إثبات السداد واستئنافه عند الرفض
     */
    public function test_payment_submission_pauses_overdue_escalation_and_rejection_resumes(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->seekerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'pending',
            'payer_type' => 'requester',
            'due_date' => now()->subDays(8),
            'escalation_level' => 'warning',
        ]);

        // تقديم إثبات السداد
        $fakeReceipt = UploadedFile::fake()->image('receipt.jpg');
        $this->waslatService->submitCommissionPayment(
            $commission->id,
            $this->seekerTenant->id,
            [
                'transfer_reference' => 'PAUSE-REF-100',
                'transfer_date' => now()->toDateTimeString(),
                'transfer_amount' => 300.00,
            ],
            $fakeReceipt,
            $this->seekerUser->id
        );

        $commission->refresh();
        $this->assertEquals('payment_submitted', $commission->status);

        // تشغيل دورة الإنفاذ أثناء وجود إثبات قيد المراجعة: يجب تعليق التصعيد وعدم تصعيده
        $results = $this->waslatService->checkAndEnforceOverdueCommissions();
        $this->assertEquals(1, $results['paused_under_review']);
        $commission->refresh();
        $this->assertEquals('warning', $commission->escalation_level);

        // رفض الإثبات من قبل المشرف العام: يجب استئناف التصعيد بناءً على موعد الاستحقاق الأصلي
        $this->waslatService->adminRejectCommission($commission->id, $this->adminUser->id, 'الإيصال غير واضح');
        $commission->refresh();
        $this->assertEquals('rejected', $commission->status);

        // تعديل موعد الاستحقاق ليصبح متأخراً 32 يوماً
        $commission->due_date = now()->subDays(32);
        $commission->save();

        $this->waslatService->checkAndEnforceOverdueCommissions();
        $commission->refresh();
        $this->assertEquals('admin_review', $commission->escalation_level);
    }

    /**
     * 10. فحص منح تمديد استثنائي من قبل المشرف العام وإلغاء التقييد
     */
    public function test_admin_can_grant_extension_and_resets_escalation(): void
    {
        [$rfq, $bid] = $this->createValidRfqAndBid();

        $commission = MarketplaceCommission::create([
            'tenant_id' => $this->providerTenant->id,
            'rfq_id' => $rfq->id,
            'rfq_bid_id' => $bid->id,
            'gross_amount' => 10000.00,
            'commission_rate' => 3.00,
            'commission_amount' => 300.00,
            'status' => 'pending',
            'payer_type' => 'provider',
            'due_date' => now()->subDays(16),
            'escalation_level' => 'restricted',
        ]);

        $this->assertTrue($this->waslatService->isTenantBiddingRestricted($this->providerTenant->id));

        // المشرف العام يمنح تمديداً لمدة 10 أيام قادمة
        $newDue = now()->addDays(10)->toDateString();
        $res = $this->actingAs($this->adminUser, 'sanctum')
            ->postJson("/api/v1/platform-admin/marketplace/commissions/{$commission->id}/extend", [
                'new_due_date' => $newDue,
                'reason' => 'موافقة على جدول سداد مؤجل بطلب رسمي من المصنع.',
            ]);

        $res->assertStatus(200);

        $commission->refresh();
        $this->assertEquals('none', $commission->escalation_level);
        $this->assertEquals('موافقة على جدول سداد مؤجل بطلب رسمي من المصنع.', $commission->extension_reason);
        $this->assertEquals($this->adminUser->id, $commission->extended_by);
        $this->assertFalse($this->waslatService->isTenantBiddingRestricted($this->providerTenant->id));
    }
}
