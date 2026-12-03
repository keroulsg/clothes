<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\FactorySubscription;
use App\Models\MarketplaceRequesterSubscription;
use App\Models\SubscriptionPaymentRequest;
use App\Models\Tenant;
use App\Models\User;
use App\Services\SubscriptionUsageService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class PlatformAdminController extends Controller
{
    /**
     * تفعيل اشتراك المستأجر يدوياً بواسطة المشرف العام مع التحقق الصارم من كود التفويض وسجل الرقابة
     * المسار لا يتطلب سياق مستأجر ويعمل بصلاحيات مشرف المنصة الحصرية
     */
    public function activateSubscription(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'authorization_code' => 'required|string',
            'authorized_by' => 'required|string|min:5|max:255',
            'reason' => 'required|string|min:10|max:1000',
            'plan_tier' => 'required|string|in:starter,professional,enterprise',
        ]);

        // 1. التحقق من كود التفويض الأمني للمنصة ومقارنته بالمفتاح المشفر في بيئة التشغيل
        $platformKey = config('services.platform.admin_activation_key', env('PLATFORM_ADMIN_ACTIVATION_KEY'));
        if (empty($platformKey)) {
            return response()->json([
                'error' => 'ServerMisconfiguration',
                'message' => 'أمان: مفتاح تفويض المشرف العام غير مهيأ في بيئة التشغيل. تم إغلاق مسار التفعيل لضمان الأمان (Fail-Closed).',
            ], 500);
        }

        $isCodeValid = hash_equals(
            hash('sha256', (string) $platformKey),
            hash('sha256', (string) $validated['authorization_code'])
        );

        if (!$isCodeValid) {
            return response()->json([
                'error' => 'InvalidAuthorizationCode',
                'message' => 'أمان: كود التفويض الإداري المرفق غير صالح أو غير معتمد من إدارة المنصة.',
            ], 403);
        }

        return DB::transaction(function () use ($request, $adminUser, $id, $validated) {
            $tenant = Tenant::withoutGlobalScopes()->lockForUpdate()->findOrFail($id);

            $settings = $tenant->settings ?? [];
            $subscription = $settings['subscription'] ?? [];

            $oldValues = $subscription;

            $subscription['status'] = 'active';
            $subscription['is_paid'] = true;
            $subscription['plan_tier'] = $validated['plan_tier'];
            $subscription['activated_at'] = now()->toIso8601String();
            $subscription['expires_at'] = now()->addYear()->toIso8601String();
            $subscription['manual_activation'] = [
                'admin_user_id' => $adminUser->id,
                'admin_email' => $adminUser->email,
                'authorized_by' => $validated['authorized_by'],
                'reason' => $validated['reason'],
                'timestamp' => now()->toIso8601String(),
                'ip_address' => $request->ip(),
            ];

            $tenant->settings = array_merge($settings, ['subscription' => $subscription]);
            $tenant->status = 'active';
            $tenant->plan_tier = $validated['plan_tier'];
            $tenant->save();

            AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'user_id' => $adminUser->id,
                'action' => 'admin_manual_activation',
                'auditable_type' => Tenant::class,
                'auditable_id' => $tenant->id,
                'old_values' => $oldValues,
                'new_values' => $subscription['manual_activation'],
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'activated',
                'message' => 'تم تفعيل اشتراك الشركة يدوياً بواسطة المشرف العام وتوثيق سجل الرقابة والتدقيق.',
                'tenant' => [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'status' => $tenant->status,
                    'plan_tier' => $tenant->plan_tier,
                    'is_paid' => true,
                ],
                'subscription' => $subscription,
            ], 200);
        });
    }

    /**
     * إحصائيات ونظرة عامة على منصة SaaS السحابية (Platform Metrics)
     */
    public function overview(Request $request): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $totalTenants = Tenant::withoutGlobalScopes()->count();
        $activeSubscribers = Tenant::withoutGlobalScopes()->where('status', 'active')->count();
        $trialTenants = Tenant::withoutGlobalScopes()->where('status', 'trial')->count();
        $suspendedTenants = Tenant::withoutGlobalScopes()->where('status', 'suspended')->count();
        $pendingPaymentTenants = Tenant::withoutGlobalScopes()->whereIn('status', ['pending_payment', 'pending_review', 'pending_approval'])->count();
        $totalUsers = User::withoutGlobalScopes()->count();

        // Subscriptions
        $activeErpSubscriptions = FactorySubscription::withoutGlobalScopes()->where('status', 'active')->count();
        $activeWwSubscriptions = MarketplaceRequesterSubscription::withoutGlobalScopes()->where('status', 'active')->count();

        // Expired Subscriptions
        $expiredSubscriptions = FactorySubscription::withoutGlobalScopes()
            ->where(function ($q) {
                $q->where('status', 'expired')
                  ->orWhere(function ($sub) {
                      $sub->whereNotNull('current_period_end')->where('current_period_end', '<', now());
                  });
            })->count();

        // Payment Requests
        $pendingReviews = SubscriptionPaymentRequest::withoutGlobalScopes()->where('status', 'pending')->count();
        $approvedPaymentsCount = SubscriptionPaymentRequest::withoutGlobalScopes()->where('status', 'approved')->count();
        $rejectedPaymentsCount = SubscriptionPaymentRequest::withoutGlobalScopes()->where('status', 'rejected')->count();

        // Real Verified Revenue from approved payment requests only
        $verifiedRevenue = (float) SubscriptionPaymentRequest::withoutGlobalScopes()
            ->where('status', 'approved')
            ->sum('submitted_amount');

        // Pending Revenue
        $pendingRevenue = (float) SubscriptionPaymentRequest::withoutGlobalScopes()
            ->where('status', 'pending')
            ->sum('submitted_amount');

        $tierCounts = [
            'starter' => Tenant::withoutGlobalScopes()->where('plan_tier', 'starter')->count(),
            'professional' => Tenant::withoutGlobalScopes()->where('plan_tier', 'professional')->count(),
            'enterprise' => Tenant::withoutGlobalScopes()->where('plan_tier', 'enterprise')->count(),
        ];

        $recentAudits = AuditLog::withoutGlobalScopes()
            ->with(['user:id,name,email,role'])
            ->orderBy('created_at', 'desc')
            ->take(8)
            ->get();

        return response()->json([
            'metrics' => [
                'total_tenants' => $totalTenants,
                'active_tenants' => $activeSubscribers,
                'active_subscribers' => $activeSubscribers,
                'trial_tenants' => $trialTenants,
                'suspended_tenants' => $suspendedTenants,
                'pending_payment_tenants' => $pendingPaymentTenants,
                'pending_payment_reviews' => $pendingReviews,
                'pending_reviews_count' => $pendingReviews,
                'approved_payments_count' => $approvedPaymentsCount,
                'rejected_payments_count' => $rejectedPaymentsCount,
                'active_erp_subscriptions' => $activeErpSubscriptions,
                'active_ww_subscriptions' => $activeWwSubscriptions,
                'expired_subscriptions' => $expiredSubscriptions,
                'verified_revenue' => $verifiedRevenue,
                'pending_revenue' => $pendingRevenue,
                'total_users' => $totalUsers,
                'tier_counts' => $tierCounts,
            ],
            'recent_audits' => $recentAudits,
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    /**
     * دليل المشتركين والمستأجرين في النظام (Subscribers Directory)
     */
    public function tenants(Request $request): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $query = Tenant::withoutGlobalScopes()
            ->withCount(['users', 'branches'])
            ->orderBy('created_at', 'desc');

        if ($request->filled('search')) {
            $search = trim($request->query('search'));
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%")
                  ->orWhere('id', 'like', "%{$search}%")
                  ->orWhere('subdomain', 'like', "%{$search}%");
            });
        }

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('status', $request->query('status'));
        }

        if ($request->filled('plan_tier') && $request->query('plan_tier') !== 'all') {
            $query->where('plan_tier', $request->query('plan_tier'));
        }

        if ($request->filled('payment_status') && $request->query('payment_status') !== 'all') {
            if ($request->query('payment_status') === 'paid') {
                $query->where(function ($q) {
                    $q->where('settings->subscription->is_paid', true)
                      ->orWhere('settings->subscription->is_paid', 1)
                      ->orWhere('settings->subscription->is_paid', '1')
                      ->orWhere('settings->subscription->is_paid', 'true');
                });
            } elseif ($request->query('payment_status') === 'unpaid') {
                $query->where(function ($q) {
                    $q->where('settings->subscription->is_paid', false)
                      ->orWhere('settings->subscription->is_paid', 0)
                      ->orWhere('settings->subscription->is_paid', '0')
                      ->orWhere('settings->subscription->is_paid', 'false')
                      ->orWhereNull('settings->subscription->is_paid')
                      ->orWhereNull('settings');
                });
            }
        }

        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);
        $paginated = $query->paginate($perPage);

        // Enhance collection with live subscription and payment info
        $paginated->getCollection()->transform(function ($tenant) {
            $latestPayment = SubscriptionPaymentRequest::withoutGlobalScopes()
                ->where('tenant_id', $tenant->id)
                ->latest()
                ->first();

            $pendingPaymentsCount = SubscriptionPaymentRequest::withoutGlobalScopes()
                ->where('tenant_id', $tenant->id)
                ->where('status', 'pending')
                ->count();

            $erpSub = FactorySubscription::withoutGlobalScopes()
                ->where('tenant_id', $tenant->id)
                ->with('plan')
                ->first();

            return [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'code' => $tenant->code,
                'subdomain' => $tenant->subdomain,
                'domain' => $tenant->subdomain ? "{$tenant->subdomain}.garmentos.cloud" : null,
                'tenant_type' => $tenant->tenant_type ?? 'factory',
                'status' => $tenant->status,
                'plan_tier' => $tenant->plan_tier,
                'is_paid' => $tenant->isPaid(),
                'has_active_access' => $tenant->hasActiveAccess(),
                'users_count' => $tenant->users_count,
                'branches_count' => $tenant->branches_count,
                'created_at' => $tenant->created_at?->toIso8601String(),
                'expires_at' => $tenant->settings['subscription']['expires_at'] ?? $erpSub?->current_period_end?->toIso8601String(),
                'latest_payment' => $latestPayment ? [
                    'id' => $latestPayment->id,
                    'status' => $latestPayment->status,
                    'amount' => (float) $latestPayment->submitted_amount,
                    'payment_method' => $latestPayment->payment_method,
                    'transfer_reference' => $latestPayment->transfer_reference,
                    'created_at' => $latestPayment->created_at?->toIso8601String(),
                ] : null,
                'pending_payment_requests_count' => $pendingPaymentsCount,
            ];
        });

        return response()->json($paginated);
    }

    /**
     * عرض تفاصيل مستأجر محدد للمشرف العام
     */
    public function showTenant(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $tenant = Tenant::withoutGlobalScopes()
            ->with(['branches', 'users' => function ($q) {
                $q->select('id', 'tenant_id', 'name', 'email', 'role', 'is_active', 'created_at');
            }])
            ->findOrFail($id);

        $erpSub = FactorySubscription::withoutGlobalScopes()
            ->where('tenant_id', $id)
            ->with(['plan.meters'])
            ->first();

        $wwSub = MarketplaceRequesterSubscription::withoutGlobalScopes()
            ->where('tenant_id', $id)
            ->first();

        $paymentRequests = SubscriptionPaymentRequest::withoutGlobalScopes()
            ->where('tenant_id', $id)
            ->with('reviewer:id,name,email')
            ->orderBy('created_at', 'desc')
            ->get();

        $usageReport = null;
        try {
            $usageReport = app(SubscriptionUsageService::class)->getTenantUsageReport($id);
        } catch (\Throwable $e) {
            // Safe fallback
        }

        $auditLogs = AuditLog::withoutGlobalScopes()
            ->where('tenant_id', $id)
            ->with('user:id,name,email')
            ->orderBy('created_at', 'desc')
            ->take(20)
            ->get();

        return response()->json([
            'tenant' => [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'code' => $tenant->code,
                'subdomain' => $tenant->subdomain,
                'status' => $tenant->status,
                'plan_tier' => $tenant->plan_tier,
                'currency' => $tenant->currency,
                'timezone' => $tenant->timezone,
                'tenant_type' => $tenant->tenant_type ?? 'factory',
                'is_paid' => $tenant->isPaid(),
                'has_active_access' => $tenant->hasActiveAccess(),
                'created_at' => $tenant->created_at?->toIso8601String(),
                'settings' => $tenant->settings,
                'branches' => $tenant->branches,
                'users' => $tenant->users,
            ],
            'erp_subscription' => $erpSub,
            'marketplace_subscription' => $wwSub,
            'payment_history' => $paymentRequests,
            'usage_report' => $usageReport,
            'audit_logs' => $auditLogs,
        ]);
    }

    /**
     * الدخول كمدير للمصنع واستعراض شاشاته وبياناته (Impersonate Tenant ERP)
     */
    public function impersonateTenant(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'UnauthorizedPlatformAdmin',
                'message' => 'هذه العملية تتطلب صلاحيات مدير المنصة الأعلى.',
            ], 403);
        }

        $tenant = Tenant::withoutGlobalScopes()->findOrFail($id);
        $user = User::withoutGlobalScopes()
            ->where('tenant_id', $tenant->id)
            ->where('role', 'company_owner')
            ->first();

        if (!$user) {
            $user = User::withoutGlobalScopes()->where('tenant_id', $tenant->id)->first();
        }

        if (!$user) {
            // حساب دخول للمشرف فقط: كلمة المرور عشوائية ولا تُعاد لأحد، فلا يمكن استخدام الحساب لتسجيل دخول عادي.
            $user = User::create([
                'tenant_id' => $tenant->id,
                'name' => 'مالك ' . $tenant->name,
                'email' => 'owner.' . ($tenant->subdomain ?: strtolower($tenant->code)) . '.' . Str::lower(Str::random(6)) . '@garmentos.local',
                'password' => bcrypt(Str::password(40)),
                'role' => 'company_owner',
            ]);
        }

        // Store impersonation metadata in token name
        $auth = \App\Support\WebSessionAuth::establish($request, $user, 'admin-impersonate');

        return response()->json([
            'message' => 'تم الانتقال لواجهة المصنع بنجاح.',
            'access_token' => $auth['access_token'],
            'token_type' => $auth['token_type'],
            'auth_mode' => $auth['auth_mode'],
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'tenant_id' => $user->tenant_id,
            ],
            'tenant' => [
                'id' => $tenant->id,
                'code' => $tenant->code,
                'name' => $tenant->name,
                'subdomain' => $tenant->subdomain,
                'tenant_type' => $tenant->tenant_type ?? 'factory',
                'status' => $tenant->status,
                'plan_tier' => $tenant->plan_tier,
                'is_paid' => $tenant->isPaid(),
                'has_active_access' => true,
            ],
        ]);
    }

    /**
     * تعليق أو تجميد حساب مستأجر (Suspend Tenant)
     */
    public function suspendTenant(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'reason' => 'required|string|min:5|max:500',
        ]);

        return DB::transaction(function () use ($request, $adminUser, $id, $validated) {
            $tenant = Tenant::withoutGlobalScopes()->lockForUpdate()->findOrFail($id);

            $oldStatus = $tenant->status;
            $tenant->status = 'suspended';
            $tenant->save();

            AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'user_id' => $adminUser->id,
                'action' => 'admin_suspend_tenant',
                'auditable_type' => Tenant::class,
                'auditable_id' => $tenant->id,
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'suspended', 'reason' => $validated['reason']],
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'suspended',
                'message' => 'تم تعليق حساب المصنع/الشركة وتوثيق السبب في سجل التدقيق.',
                'tenant' => [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'status' => $tenant->status,
                ],
            ]);
        });
    }

    /**
     * إعادة تفعيل حساب مستأجر معلق (Reactivate/Unsuspend Tenant)
     */
    public function reactivateTenant(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        return DB::transaction(function () use ($request, $adminUser, $id) {
            $tenant = Tenant::withoutGlobalScopes()->lockForUpdate()->findOrFail($id);

            $oldStatus = $tenant->status;
            $tenant->status = 'active';
            $tenant->save();

            AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'user_id' => $adminUser->id,
                'action' => 'admin_reactivate_tenant',
                'auditable_type' => Tenant::class,
                'auditable_id' => $tenant->id,
                'old_values' => ['status' => $oldStatus],
                'new_values' => ['status' => 'active'],
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'active',
                'message' => 'تم إعادة تفعيل حساب المصنع/الشركة بنجاح واستئناف الخدمات.',
                'tenant' => [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'status' => $tenant->status,
                ],
            ]);
        });
    }

    /**
     * تعديل باقة الاشتراك للشركة (Update Tenant Plan Tier)
     */
    public function updateTenantPlan(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'plan_tier' => 'required|string|in:starter,professional,enterprise',
        ]);

        return DB::transaction(function () use ($request, $adminUser, $id, $validated) {
            $tenant = Tenant::withoutGlobalScopes()->lockForUpdate()->findOrFail($id);
            $oldTier = $tenant->plan_tier;

            $tenant->plan_tier = $validated['plan_tier'];
            $settings = $tenant->settings ?? [];
            if (isset($settings['subscription'])) {
                $settings['subscription']['plan_tier'] = $validated['plan_tier'];
                $tenant->settings = $settings;
            }
            $tenant->save();

            AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'user_id' => $adminUser->id,
                'action' => 'admin_update_plan_tier',
                'auditable_type' => Tenant::class,
                'auditable_id' => $tenant->id,
                'old_values' => ['plan_tier' => $oldTier],
                'new_values' => ['plan_tier' => $validated['plan_tier']],
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'status' => 'success',
                'message' => 'تم تحديث باقة اشتراك الشركة بنجاح.',
                'tenant' => [
                    'id' => $tenant->id,
                    'name' => $tenant->name,
                    'plan_tier' => $tenant->plan_tier,
                ],
            ]);
        });
    }

    /**
     * فحص ومراقبة مؤشرات صحة النظام والبنية التحتية (System Health Indicators)
     */
    public function systemHealth(Request $request): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $dbStatus = 'healthy';
        $dbError = null;
        try {
            DB::connection()->getPdo();
            $totalTenants = Tenant::withoutGlobalScopes()->count();
        } catch (\Throwable $e) {
            $dbStatus = 'degraded';
            $dbError = \App\Support\SafeExceptionMessage::for($e);
            $totalTenants = 0;
        }

        // Test Fail-Closed Multi-Tenancy Scope
        $isolationStatus = 'enforced';
        try {
            // Without tenant binding, scoped models must return 0 records (1=0 condition)
            $scopedItems = \App\Models\InventoryItem::count();
            if ($scopedItems > 0 && !app()->has('current_tenant_id')) {
                $isolationStatus = 'breached';
            }
        } catch (\Throwable $e) {
            $isolationStatus = 'error: ' . \App\Support\SafeExceptionMessage::for($e);
        }

        return response()->json([
            'database' => [
                'driver' => DB::connection()->getDriverName(),
                'status' => $dbStatus,
                'error' => $dbError,
            ],
            'multi_tenancy' => [
                'isolation' => $isolationStatus,
                'fail_closed' => true,
            ],
            'environment' => [
                'php_version' => PHP_VERSION,
                'laravel_version' => app()->version(),
                'env' => app()->environment(),
                'memory_usage_mb' => round(memory_get_usage(true) / 1024 / 1024, 2),
            ],
            'counts' => [
                'tenants' => $totalTenants,
                'users' => User::withoutGlobalScopes()->count(),
                'audit_logs' => AuditLog::withoutGlobalScopes()->count(),
            ],
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    /**
     * دليل مستخدمي المنصة والشركات (Platform & Tenant Users Directory)
     */
    public function users(Request $request): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $query = User::withoutGlobalScopes()
            ->with('tenant:id,name,code')
            ->orderBy('created_at', 'desc');

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('role') && $request->query('role') !== 'all') {
            $query->where('role', $request->query('role'));
        }

        $perPage = min(max((int) $request->query('per_page', 15), 5), 50);
        return response()->json($query->paginate($perPage));
    }

    /**
     * سجل التدقيق والرقابة الإدارية العام للمنصة (Platform Audit Logs)
     */
    public function auditLogs(Request $request): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $query = AuditLog::withoutGlobalScopes()
            ->with(['user:id,name,email,role'])
            ->orderBy('created_at', 'desc');

        if ($request->filled('action')) {
            $query->where('action', $request->query('action'));
        }

        if ($request->filled('tenant_id')) {
            $query->where('tenant_id', $request->query('tenant_id'));
        }

        $perPage = min(max((int) $request->query('per_page', 20), 5), 100);
        $logs = $query->paginate($perPage);

        return response()->json($logs);
    }

    /**
     * قائمة النطاقات وتكوينات العناوين للشركات المسجلة (Domain Management Overview)
     */
    public function domains(Request $request): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $query = Tenant::withoutGlobalScopes()
            ->select('id', 'name', 'code', 'subdomain', 'custom_domain', 'status', 'plan_tier', 'settings', 'created_at')
            ->orderBy('created_at', 'desc');

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('code', 'like', "%{$search}%")
                  ->orWhere('subdomain', 'like', "%{$search}%")
                  ->orWhere('custom_domain', 'like', "%{$search}%");
            });
        }

        $perPage = min(max((int) $request->query('per_page', 20), 5), 50);
        $tenants = $query->paginate($perPage);

        $baseDomain = config('app.platform_base_domain', env('PLATFORM_BASE_DOMAIN', 'garmentos.cloud'));

        $tenants->getCollection()->transform(function ($tenant) use ($baseDomain) {
            $domainSettings = $tenant->settings['domain'] ?? [];
            return [
                'id' => $tenant->id,
                'name' => $tenant->name,
                'code' => $tenant->code,
                'status' => $tenant->status,
                'subdomain' => $tenant->subdomain,
                'full_platform_domain' => $tenant->subdomain ? "{$tenant->subdomain}.{$baseDomain}" : null,
                'custom_domain' => $tenant->custom_domain,
                'custom_domain_status' => $domainSettings['custom_domain_status'] ?? ($tenant->custom_domain ? 'pending_verification' : 'not_configured'),
                'custom_domain_enabled' => (bool) ($domainSettings['custom_domain_enabled'] ?? true),
                'verification_token' => $domainSettings['verification_token'] ?? null,
                'verified_at' => $domainSettings['verified_at'] ?? null,
                'last_checked_at' => $domainSettings['last_checked_at'] ?? null,
                'last_failure_reason' => $domainSettings['last_failure_reason'] ?? null,
            ];
        });

        return response()->json([
            'domains' => $tenants,
            'base_domain' => $baseDomain,
        ]);
    }

    /**
     * تحديث النطاق الفرعي للمستأجر (Update Tenant Subdomain)
     */
    public function updateSubdomain(Request $request, string $id, \App\Services\DomainResolutionService $domainResolver): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'subdomain' => 'required|string|min:3|max:63',
        ]);

        try {
            $validation = $domainResolver->validateSubdomain($validated['subdomain'], $id);
        } catch (\InvalidArgumentException $e) {
            return response()->json([
                'error' => 'InvalidSubdomain',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }

        return DB::transaction(function () use ($request, $adminUser, $id, $validation) {
            $tenant = Tenant::withoutGlobalScopes()->lockForUpdate()->findOrFail($id);
            $oldSubdomain = $tenant->subdomain;

            $tenant->subdomain = $validation['subdomain'];
            $tenant->save();

            AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'user_id' => $adminUser->id,
                'action' => 'admin_update_subdomain',
                'auditable_type' => Tenant::class,
                'auditable_id' => $tenant->id,
                'old_values' => ['subdomain' => $oldSubdomain],
                'new_values' => ['subdomain' => $tenant->subdomain],
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'message' => 'تم تحديث النطاق الفرعي للمستأجر بنجاح.',
                'tenant_id' => $tenant->id,
                'subdomain' => $tenant->subdomain,
                'full_domain' => $validation['full_domain'],
            ]);
        });
    }

    /**
     * تحديث أو تعيين النطاق المخصص للمستأجر (Update Custom Domain)
     */
    public function updateCustomDomain(Request $request, string $id, \App\Services\DomainResolutionService $domainResolver): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $validated = $request->validate([
            'custom_domain' => 'nullable|string|max:255',
        ]);

        $customDomain = $validated['custom_domain'] ? strtolower(trim($validated['custom_domain'])) : null;

        if ($customDomain !== null) {
            try {
                $domainResolver->validateCustomDomain($customDomain, $id);
            } catch (\InvalidArgumentException $e) {
                return response()->json([
                    'error' => 'InvalidCustomDomain',
                    'message' => \App\Support\SafeExceptionMessage::for($e),
                ], 422);
            }
        }

        return DB::transaction(function () use ($request, $adminUser, $id, $customDomain, $domainResolver) {
            $tenant = Tenant::withoutGlobalScopes()->lockForUpdate()->findOrFail($id);
            $oldDomain = $tenant->custom_domain;

            $settings = $tenant->settings ?? [];
            $domainSettings = $settings['domain'] ?? [];

            if ($customDomain === null) {
                $tenant->custom_domain = null;
                $domainSettings['custom_domain_status'] = 'not_configured';
                $domainSettings['verification_token'] = null;
                $domainSettings['verified_at'] = null;
            } else {
                $verificationToken = $domainResolver->generateVerificationToken($tenant);
                $tenant->custom_domain = $customDomain;
                $domainSettings['custom_domain_status'] = 'pending_verification';
                $domainSettings['verification_token'] = $verificationToken;
                $domainSettings['custom_domain_enabled'] = true;
                $domainSettings['created_at'] = now()->toIso8601String();
            }

            $settings['domain'] = $domainSettings;
            $tenant->settings = $settings;
            $tenant->save();

            AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenant->id,
                'user_id' => $adminUser->id,
                'action' => 'admin_update_custom_domain',
                'auditable_type' => Tenant::class,
                'auditable_id' => $tenant->id,
                'old_values' => ['custom_domain' => $oldDomain],
                'new_values' => [
                    'custom_domain' => $customDomain,
                    'status' => $domainSettings['custom_domain_status'] ?? null,
                ],
                'ip_address' => $request->ip(),
            ]);

            return response()->json([
                'message' => $customDomain ? 'تم تسجيل النطاق المخصص وهو في انتظار استكمال وتوثيق سجلات DNS.' : 'تمت إزالة النطاق المخصص بنجاح.',
                'tenant_id' => $tenant->id,
                'custom_domain' => $tenant->custom_domain,
                'domain_settings' => $domainSettings,
            ]);
        });
    }

    /**
     * التحقق من سجلات DNS وتوثيق النطاق المخصص (Verify Custom Domain)
     */
    public function verifyCustomDomain(Request $request, string $id, \App\Services\DomainResolutionService $domainResolver): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $tenant = Tenant::withoutGlobalScopes()->findOrFail($id);

        if (!$tenant->custom_domain) {
            return response()->json([
                'error' => 'NoCustomDomainConfigured',
                'message' => 'لم يتم تكوين أي نطاق مخصص لهذا المستأجر.',
            ], 422);
        }

        if ($request->boolean('mock_verify') && app()->environment('local', 'testing')) {
            $settings = $tenant->settings ?? [];
            $settings['domain']['allow_test_mock_dns'] = true;
            $tenant->settings = $settings;
        }

        $result = $domainResolver->verifyCustomDomainDns($tenant);

        $settings = $tenant->settings ?? [];
        $domainSettings = $settings['domain'] ?? [];
        $domainSettings['last_checked_at'] = now()->toIso8601String();

        if ($result['verified']) {
            $domainSettings['custom_domain_status'] = 'verified';
            $domainSettings['verified_at'] = $result['verified_at'];
            $domainSettings['last_failure_reason'] = null;
        } else {
            $domainSettings['custom_domain_status'] = $result['status'];
            $domainSettings['last_failure_reason'] = $result['message'];
        }

        $settings['domain'] = $domainSettings;
        $tenant->settings = $settings;
        $tenant->save();

        AuditLog::withoutGlobalScopes()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $adminUser->id,
            'action' => 'admin_verify_custom_domain',
            'auditable_type' => Tenant::class,
            'auditable_id' => $tenant->id,
            'old_values' => [],
            'new_values' => [
                'status' => $domainSettings['custom_domain_status'],
                'verified' => $result['verified'],
                'message' => $result['message'],
            ],
            'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'verified' => $result['verified'],
            'status' => $domainSettings['custom_domain_status'],
            'message' => $result['message'],
            'domain_settings' => $domainSettings,
        ]);
    }

    /**
     * تفعيل أو تعطيل النطاق المخصص دون حذفه (Toggle Custom Domain Status)
     */
    public function toggleDomainStatus(Request $request, string $id): JsonResponse
    {
        $adminUser = $request->user();
        if (!$adminUser || $adminUser->role !== 'platform_admin') {
            return response()->json([
                'error' => 'PlatformAdminOnly',
                'message' => 'أمان: هذا الإجراء مقصور على مشرفي منصة GarmentOS Cloud المعتمدين فقط.',
            ], 403);
        }

        $tenant = Tenant::withoutGlobalScopes()->findOrFail($id);
        $settings = $tenant->settings ?? [];
        $domainSettings = $settings['domain'] ?? [];

        $currentEnabled = (bool) ($domainSettings['custom_domain_enabled'] ?? true);
        $newEnabled = !$currentEnabled;

        $domainSettings['custom_domain_enabled'] = $newEnabled;
        $settings['domain'] = $domainSettings;
        $tenant->settings = $settings;
        $tenant->save();

        AuditLog::withoutGlobalScopes()->create([
            'tenant_id' => $tenant->id,
            'user_id' => $adminUser->id,
            'action' => 'admin_toggle_custom_domain',
            'auditable_type' => Tenant::class,
            'auditable_id' => $tenant->id,
            'old_values' => ['custom_domain_enabled' => $currentEnabled],
            'new_values' => ['custom_domain_enabled' => $newEnabled],
            'ip_address' => $request->ip(),
        ]);

        return response()->json([
            'message' => $newEnabled ? 'تم تفعيل توجيه النطاق المخصص.' : 'تم إيقاف توجيه النطاق المخصص بأمان دون مساس بالبيانات.',
            'custom_domain_enabled' => $newEnabled,
        ]);
    }

    /**
     * لوحة المشرف العام: قائمة جميع عمولات منصة وصلة ورش (Marketplace Commissions Queue)
     */
    public function adminListCommissions(Request $request): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $waslatService = app(\App\Services\WaslatWorshService::class);
        $filters = $request->only(['status', 'payer_type', 'search', 'per_page']);
        $commissions = $waslatService->adminListCommissions($filters);

        return response()->json($commissions);
    }

    /**
     * لوحة المشرف العام: تفاصيل عمولة معينة
     */
    public function adminShowCommission(Request $request, string $id): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $commission = $waslatService->getCommission($id, '', true);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], $e->getStatusCode());
        }

        return response()->json(['commission' => $commission]);
    }

    /**
     * لوحة المشرف العام: معاينة أو تنزيل إيصال سداد العمولة
     */
    public function adminCommissionReceipt(Request $request, string $id)
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $fileData = $waslatService->getCommissionReceiptForDownload($id, '', true);
        } catch (\Symfony\Component\HttpKernel\Exception\HttpException $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], $e->getStatusCode());
        }

        return \Illuminate\Support\Facades\Storage::disk('local')->response(
            $fileData['storage_path'],
            $fileData['filename'],
            ['Content-Type' => $fileData['mime_type']],
            'inline'
        );
    }

    /**
     * لوحة المشرف العام: اعتماد وتأكيد استلام تحويل إنستاباي يدوياً
     */
    public function adminApproveCommission(Request $request, string $id): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $validated = $request->validate([
            'notes' => 'nullable|string|max:500',
        ]);

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $commission = $waslatService->adminApproveCommission($id, $admin->id, $validated['notes'] ?? null);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 422);
        } catch (\Throwable $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 500);
        }

        return response()->json([
            'message' => 'تم تأكيد استلام تحويل إنستاباي واعتماد العمولة بنجاح.',
            'commission' => $commission,
        ]);
    }

    /**
     * لوحة المشرف العام: رفض إثبات سداد العمولة مع إلزامية السبب
     */
    public function adminRejectCommission(Request $request, string $id): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $validated = $request->validate([
            'rejection_reason' => 'required|string|min:5|max:500',
            'notes' => 'nullable|string|max:500',
        ]);

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $commission = $waslatService->adminRejectCommission($id, $admin->id, $validated['rejection_reason'], $validated['notes'] ?? null);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 422);
        } catch (\Throwable $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 500);
        }

        return response()->json([
            'message' => 'تم رفض إثبات سداد العمولة مع حفظ السبب وإتاحته للمستأجر لتعديله.',
            'commission' => $commission,
        ]);
    }

    /**
     * لوحة المشرف العام: إعفاء العمولة بقرار إداري
     */
    public function adminWaiveCommission(Request $request, string $id): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $validated = $request->validate([
            'waive_reason' => 'required|string|min:5|max:500',
        ]);

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $commission = $waslatService->adminWaiveCommission($id, $admin->id, $validated['waive_reason']);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 422);
        } catch (\Throwable $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 500);
        }

        return response()->json([
            'message' => 'تم إعفاء العمولة بنجاح وتسجيل القرار في سجل التدقيق.',
            'commission' => $commission,
        ]);
    }

    /**
     * لوحة المشرف العام: منح تمديد استثنائي لمهلة سداد العمولة
     */
    public function adminGrantCommissionExtension(Request $request, string $id): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $validated = $request->validate([
            'new_due_date' => 'required|date|after:today',
            'reason' => 'required|string|min:5|max:500',
        ]);

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $commission = $waslatService->adminGrantExtension($id, $admin->id, $validated['new_due_date'], $validated['reason']);
        } catch (\InvalidArgumentException $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 422);
        } catch (\Throwable $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 500);
        }

        return response()->json([
            'message' => 'تم تمديد مهلة سداد العمولة بنجاح وتسجيل السبب في سجل التدقيق.',
            'commission' => $commission,
        ]);
    }

    /**
     * لوحة المشرف العام: تشغيل دورة الفحص وتصعيد الإنذارات للمتأخرات يدوياً
     */
    public function adminEnforceCommissions(Request $request): JsonResponse
    {
        $admin = $request->user();
        if (!$admin || $admin->role !== 'platform_admin') {
            return response()->json(['error' => 'PlatformAdminOnly'], 403);
        }

        $waslatService = app(\App\Services\WaslatWorshService::class);
        try {
            $results = $waslatService->checkAndEnforceOverdueCommissions();
        } catch (\Throwable $e) {
            return response()->json(['message' => \App\Support\SafeExceptionMessage::for($e)], 500);
        }

        return response()->json([
            'message' => 'تم تنفيذ دورة فحص وتصعيد متأخرات العمولات بنجاح.',
            'results' => $results,
        ]);
    }
}
