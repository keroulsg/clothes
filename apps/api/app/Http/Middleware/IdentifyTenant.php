<?php

namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class IdentifyTenant
{
    /**
     * التحقق الصارم من هوية المستأجر والمصادقة ومنع التسلل بين الشركات (IDOR Prevention & Multi-Tenant Isolation)
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user() ?: auth('sanctum')->user() ?: auth()->user();

        // 1. أمان حرج: رفض أي طلب غير موثق بالدخول
        if (!$user) {
            return response()->json([
                'error' => 'Unauthenticated',
                'message' => 'يجب تسجيل الدخول أولاً للوصول إلى بيانات وعمليات المؤسسة.',
            ], 401);
        }

        // 2. التحقق من حالة تفعيل حساب المستخدم
        if (!$user->is_active) {
            return response()->json([
                'error' => 'UserAccountDeactivated',
                'message' => 'تم تعطيل هذا الحساب. يرجى مراجعة إدارة النظام.',
            ], 403);
        }

        // 3. تحديد هوية المستأجر بحسب دور المستخدم
        if ($user->role === 'platform_admin') {
            // المشرف العام يمكنه التبديل عبر الهيدر لأغراض المساعدة التقنية أو العرض التوضيحي
            $tenantId = $request->header('X-Tenant-ID') ?: $user->tenant_id;
            if (!$tenantId) {
                $firstActiveTenant = Tenant::withoutGlobalScopes()->where('status', 'active')->first()
                    ?: Tenant::withoutGlobalScopes()->first();
                $tenantId = $firstActiveTenant?->id;
            }
        } else {
            if (!$user->tenant_id) {
                return response()->json([
                    'error' => 'TenantAssignmentRequired',
                    'message' => 'المستخدم غير مرتبط بأي شركة مسجلة.',
                ], 403);
            }

            // منع التلاعب برأس X-Tenant-ID لمنع اختراق الشركات الأخرى
            $headerTenantId = $request->header('X-Tenant-ID');
            if ($headerTenantId && $headerTenantId !== $user->tenant_id) {
                return response()->json([
                    'error' => 'CrossTenantAccessDenied',
                    'message' => 'محاولة وصول غير مصرح بها لبيانات شركة أخرى.',
                ], 403);
            }

            $tenantId = $user->tenant_id;
        }

        // 4. التحقق من وجود الشركة وحالة اشتراكها
        if ($tenantId) {
            $tenant = Tenant::withoutGlobalScopes()->find($tenantId);

            if (!$tenant) {
                return response()->json([
                    'error' => 'TenantNotFound',
                    'message' => 'بيانات الشركة غير موجودة في النظام.',
                ], 404);
            }

            if (in_array($tenant->status, ['suspended', 'cancelled'])) {
                return response()->json([
                    'error' => 'TenantSuspended',
                    'message' => 'حساب الشركة موقوف حالياً. يرجى التواصل مع إدارة الاشتراكات لتسوية وتفعيل الخدمة.',
                ], 403);
            }

            // 4.5 حظر حسابات طالبي الخدمة المستقلين من دخول وحدات الـ ERP أو إنشاء الورش (Marketplace Requester Gating)
            if ($user->role !== 'platform_admin' && $tenant->isMarketplaceRequester()) {
                $isAllowedForRequester = $request->is('api/v1/tenant/profile')
                    || $request->is('api/v1/auth/*')
                    || $request->is('api/v1/subscriptions/*')
                    || $request->is('api/v1/waslat-worsh/rfqs*')
                    || $request->is('api/v1/waslat-worsh/eligibility');

                // حظر إنشاء ملف ورشة لطالبي الخدمة
                if ($request->is('api/v1/waslat-worsh/workshops*') && $request->isMethod('POST')) {
                    $isAllowedForRequester = false;
                }

                if (!$isAllowedForRequester) {
                    return response()->json([
                        'error' => 'ERP_ACCESS_DENIED',
                        'error_code' => 'ERP_ACCESS_DENIED',
                        'message' => 'حساب طالب الخدمة المستقل غير مصرح له بالوصول إلى وحدات تخطيط الموارد ERP أو إنشاء ورش. يرجى الترقية إلى باقة مصنع متكامل.',
                    ], 403);
                }
            }

            // 4.6 حظر المصانع غير المسددة أو التي بانتظار اعتماد السداد (Payment Gating & Commercial Lifecycle)
            if ($user->role !== 'platform_admin' && !$tenant->isMarketplaceRequester()) {
                $isLegacyUnpaidTrial = $tenant->status === 'trial' && !$tenant->isPaid() && !config('app.allow_unpaid_trials', false);
                $isPendingPayment = in_array($tenant->status, ['pending_payment', 'pending_review', 'pending_approval'], true)
                    || $isLegacyUnpaidTrial;

                if ($isPendingPayment) {
                    $isAllowedWhilePending = $request->is('api/v1/tenant/profile')
                        || $request->is('api/v1/auth/*')
                        || $request->is('api/v1/subscription*')
                        || $request->is('api/v1/tenant/subscription*')
                        || $request->is('api/v1/tenant/payment*')
                        || $request->is('api/v1/waslat-worsh*');

                    if (!$isAllowedWhilePending) {
                        return response()->json([
                            'error' => 'SUBSCRIPTION_PENDING_APPROVAL',
                            'error_code' => 'SUBSCRIPTION_PENDING_APPROVAL',
                            'message' => 'حساب المصنع بانتظار سداد وتأكيد الاشتراك عبر إنستاباي. يرجى إتمام التحويل ورفع إثبات الدفع للاعتماد.',
                            'tenant_status' => $tenant->status,
                            'is_paid' => false,
                            'action_required' => 'payment_submission',
                            'payment_instructions' => [
                                'instapay_address' => 'garmentos@instapay',
                                'bank_name' => 'البنك الأهلي المصري (NBE)',
                                'account_number' => '12345678901234',
                                'phone_support' => '01220821706',
                                'vodafone_cash' => '01220821706',
                                'instapay_mobile' => '01220821706',
                            ],
                        ], 402);
                    }
                }
            }

            // 5. التحقق من انتهاء الفترة التجريبية أو صلاحية الاشتراك (Subscription & Trial Expiration Enforcement)
            if ($user->role !== 'platform_admin' && !$tenant->isMarketplaceRequester()) {
                if ($tenant->isTrialExpired()) {
                    $isAllowedForExpiredTrial = $request->is('api/v1/tenant/profile')
                        || $request->is('api/v1/tenant/subscription*')
                        || $request->is('api/v1/subscription*')
                        || $request->is('api/v1/auth/*');

                    if (!$isAllowedForExpiredTrial) {
                        return response()->json([
                            'error' => 'TrialExpired',
                            'error_code' => 'TrialExpired',
                            'message' => 'انتهت الفترة التجريبية للشركة. يرجى سداد وتفعيل الاشتراك لاستئناف العمليات.',
                            'trial_ends_at' => $tenant->settings['subscription']['trial_ends_at'] ?? null,
                            'subscription_status' => 'trial_expired',
                            'action_required' => 'subscription_payment',
                        ], 402);
                    }
                }

                if ($tenant->isSubscriptionExpired()) {
                    $isAllowedForExpired = $request->is('api/v1/tenant/profile')
                        || $request->is('api/v1/tenant/subscription*')
                        || $request->is('api/v1/subscription*')
                        || $request->is('api/v1/auth/*');

                    if (!$isAllowedForExpired) {
                        return response()->json([
                            'error' => 'SUBSCRIPTION_EXPIRED',
                            'error_code' => 'SUBSCRIPTION_EXPIRED',
                            'message' => 'انتهت صلاحية اشتراك المصنع. يرجى سداد وتجديد الاشتراك لاستئناف العمليات.',
                            'subscription_status' => 'expired',
                            'action_required' => 'subscription_renewal',
                        ], 402);
                    }
                }
            }

            app()->instance('current_tenant_id', $tenantId);
        } else {
            return response()->json([
                'error' => 'TenantContextMissing',
                'message' => 'لم يتم تحديد هوية الشركة.',
            ], 403);
        }

        return $next($request);
    }
}
