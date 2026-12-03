<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PaymentSubmission;
use App\Support\SafeRemoteFetch;
use App\Models\StoreOrder;
use App\Models\TenantStoreSetting;
use App\Services\DomainResolutionService;
use App\Services\StorefrontService;
use App\Services\SalesService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;

class StorefrontController extends Controller
{
    public function __construct(
        protected StorefrontService $storefrontService,
        protected DomainResolutionService $domainResolver,
        protected SalesService $salesService
    ) {}

    /**
     * واجهة المتجر العامة للمستهلكين والزوار
     * يتم تحديد المستأجر حتمياً عبر اسم النطاق/المضيف أو المعرف المعتمد بدون أي Fallback عشوائي
     */
    public function publicStore(Request $request, ?string $tenantId = null): JsonResponse
    {
        $tenant = $this->domainResolver->resolveStorefrontTenant($request, $tenantId);

        // مسار احتياطي للمصادقة المباشرة للمستأجر أو المشرف العام
        if (!$tenant && $request->user()?->tenant_id) {
            $tenant = Tenant::withoutGlobalScopes()->find($request->user()->tenant_id);
        }

        if (!$tenant && $request->user()?->role === 'platform_admin') {
            $tenant = Tenant::withoutGlobalScopes()->where('status', 'active')->where('plan_tier', 'enterprise')->first()
                ?: Tenant::withoutGlobalScopes()->where('status', 'active')->first();
        }

        if (!$tenant) {
            return response()->json([
                'error' => 'StorefrontNotFound',
                'message' => 'المتجر الإلكتروني المطلوب غير موجود أو لم يتم التحقق من نطاقه.',
            ], 404);
        }

        if (in_array($tenant->status, ['suspended', 'cancelled'], true)) {
            return response()->json([
                'error' => 'StorefrontSuspended',
                'message' => 'المتجر الإلكتروني موقوف حالياً. يرجى التواصل مع إدارة المتجر.',
            ], 403);
        }

        app()->instance('current_tenant_id', $tenant->id);

        $preview = $request->boolean('preview') || $request->query('preview') === '1';
        $wholesaleToken = $request->bearerToken() ?: $request->header('X-Wholesale-Token') ?: $request->query('wholesale_token');
        $details = $this->storefrontService->getStoreDetails($tenant->id, $preview, $wholesaleToken);

        $isOwnerOrAdmin = ($request->user() && ($request->user()->tenant_id === $tenant->id || $request->user()->role === 'platform_admin'));

        // Allow preview access even if store is toggled unpublished, so tenant owner can preview drafts live
        if (!$preview && !$isOwnerOrAdmin && isset($details['store_settings']) && !$details['store_settings']->is_store_enabled) {
            return response()->json([
                'error' => 'StorefrontDisabled',
                'message' => 'المتجر الإلكتروني غير متاح للجمهور حالياً.',
            ], 404);
        }

        // إضافة بيانات النطاق العام للواجهة
        $details['tenant'] = [
            'id' => $tenant->id,
            'name' => $tenant->name,
            'code' => $tenant->code,
            'subdomain' => $tenant->subdomain,
            'custom_domain' => $tenant->custom_domain,
            'currency' => $tenant->currency,
        ];

        return response()->json($details);
    }

    /**
     * تسجيل طلب شراء من المتجر الإلكتروني مع حجز مخزون المنتج النهائي حتى الشحن
     */
    public function placeOrder(Request $request, ?string $tenantId = null): JsonResponse
    {
        $tenant = $this->domainResolver->resolveStorefrontTenant($request, $tenantId);

        if (!$tenant) {
            return response()->json([
                'error' => 'StorefrontNotFound',
                'message' => 'لا يمكن إتمام الطلب: المتجر الإلكتروني غير موجود أو لم يتم التعرف على نطاقه.',
            ], 404);
        }

        if (in_array($tenant->status, ['suspended', 'cancelled'], true)) {
            return response()->json([
                'error' => 'StorefrontSuspended',
                'message' => 'لا يمكن تسجيل طلبات شراء حالياً: حساب هذا المتجر موقوف.',
            ], 403);
        }

        app()->instance('current_tenant_id', $tenant->id);

        $validated = $request->validate([
            'customer_name' => 'required|string|max:255',
            'customer_phone' => 'required|string|max:50',
            'customer_email' => 'nullable|email:rfc|max:255',
            'shipping_address' => 'required|string',
            'city' => 'nullable|string|max:100',
            'payment_method' => 'required|string|in:cod,instapay',
            'instapay_reference' => 'nullable|string|max:100',
            'instapay_receipt_url' => ['nullable','string','max:2048','regex:/^https:\/\/[^\s]+$/i'],
            'shipping_fee' => 'nullable|numeric|min:0',
            'channel' => 'nullable|string|in:retail,wholesale',
            'wholesale_token' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.variant_id' => 'required|uuid',
            'items.*.product_name' => 'nullable|string',
            'items.*.sku' => 'nullable|string',
            'items.*.quantity' => 'required|integer|min:1',
            'items.*.unit_price' => 'nullable|numeric|min:0',
        ]);

        try {
            $order = $this->storefrontService->placeStoreOrder($tenant->id, $validated);

            // تأكيد الطلب للعميل بالبريد (اختياري). فشل الإرسال لا يلغي الطلب.
            if (!empty($order->customer_email)) {
                try {
                    \Illuminate\Support\Facades\Mail::to($order->customer_email)
                        ->send(new \App\Mail\OrderConfirmationMail($order->loadMissing('items'), (string) ($tenant->name ?? '')));
                } catch (\Throwable $mailError) {
                    \Illuminate\Support\Facades\Log::warning('Order confirmation email failed', [
                        'order_id' => $order->id,
                        'error' => $mailError->getMessage(),
                    ]);
                }
            }

            return response()->json([
                'message' => 'تم استلام طلب الشراء بنجاح وسيتواصل معكم فريق المتجر للتأكيد والشحن',
                'order' => $order,
            ], 201);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'InvalidStoreOrder',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }

    /**
     * استعراض وتعديل إعدادات وهوية وثيم المتجر للشركة داخل الـ ERP
     */
    public function settings(): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $details = $this->storefrontService->getStoreDetails($tenantId);

        return response()->json($details);
    }

    /**
     * تحديث إعدادات وهوية المتجر
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $validated = $request->validate([
            'store_name' => 'nullable|string|max:255',
            'theme_id' => 'nullable|string|in:fashion_boutique,modern_catalog,kids_family,premium_brand,modern_fashion,kids_baby,wholesale_uniform',
            'theme_config' => 'nullable|array',
            'is_store_enabled' => 'nullable|boolean',
            'allow_cod' => 'nullable|boolean',
            'allow_card_payment' => 'nullable|boolean',
            'allow_instapay' => 'nullable|boolean',
            'instapay_account_verified' => 'nullable|boolean',
            'instapay_account_name' => 'nullable|string|max:255',
            'instapay_handle' => 'nullable|string|max:100',
            'instapay_instructions' => 'nullable|string',
            'currency' => 'nullable|string|max:10',
            'direction' => 'nullable|string|in:rtl,ltr',
            'banner_title' => 'nullable|string|max:255',
            'banner_subtitle' => 'nullable|string',
            'contact_whatsapp' => 'nullable|string|max:50',
        ]);

        try {
            $updated = $this->storefrontService->updateStoreSettings($tenantId, $validated);

            return response()->json([
                'message' => 'تم حفظ إعدادات وهوية وثيم المتجر الإلكتروني بنجاح',
                'store_settings' => $updated,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'InvalidSettings',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }

    /**
     * تكوين استوديو التصميم (القوالب، المسودة الحالية، والإعدادات المنشورة)
     */
    public function designStudio(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $data = $this->storefrontService->getDesignStudioConfig($tenantId);

        return response()->json($data);
    }

    /**
     * حفظ مسودة تعديلات التصميم (بدون التأثير على المتجر المنشور)
     */
    public function saveDraft(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $validated = $request->validate([
            'theme_id' => 'nullable|string|in:fashion_boutique,modern_catalog,kids_family,premium_brand,modern_fashion,kids_baby,wholesale_uniform',
            'theme_config' => 'nullable|array',
        ]);

        try {
            $updated = $this->storefrontService->saveDesignDraft($tenantId, $validated);

            return response()->json([
                'message' => 'تم حفظ مسودة التصميم بنجاح.',
                'store_settings' => $updated,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'InvalidTheme',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }

    /**
     * نشر تعديلات المسودة ذرياً للمتجر الحي مع أرشفة النسخة السابقة
     */
    public function publishDraft(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $updated = $this->storefrontService->publishDesign($tenantId, $request->user()?->id);

        return response()->json([
            'message' => 'تم نشر التعديلات بنجاح إلى المتجر الإلكتروني الحي.',
            'store_settings' => $updated,
        ]);
    }

    /**
     * استرجاع النسخة المنشورة السابقة
     */
    public function rollback(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        try {
            $updated = $this->storefrontService->rollbackDesign($tenantId);

            return response()->json([
                'message' => 'تم استرجاع النسخة المنشورة السابقة بنجاح.',
                'store_settings' => $updated,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'CannotRollback',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }

    /**
     * استعراض الطلبات الإلكترونية للشركة داخل لوحة التحكم
     */
    public function orders(): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $orders = $this->scopeStoreOrdersToAssignedBranches(
            StoreOrder::where('tenant_id', $tenantId),
            request()
        )->with(['items', 'paymentReviewer', 'salesOrder.warehouse'])
            ->latest()
            ->paginate(20);

        return response()->json($orders);
    }

    /**
     * تحديث حالة طلب المتجر الإلكتروني (تأكيد، شحن، تسليم، إلغاء)
     */
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $validated = $request->validate([
            'status' => 'required|string|in:new,confirmed,preparing,shipped,delivered,cancelled',
        ]);
        $nextStatus = $validated['status'];

        try {
            return DB::transaction(function () use ($id, $tenantId, $nextStatus, $request) {
                $order = $this->scopeStoreOrdersToAssignedBranches(
                    StoreOrder::where('tenant_id', $tenantId),
                    $request
                )->lockForUpdate()->findOrFail($id);

                $currentStatus = (string) $order->status;
                if ($currentStatus === $nextStatus) {
                    return response()->json([
                        'message' => 'حالة الطلب محدثة بالفعل.',
                        'order' => $order->load(['items', 'paymentReviewer']),
                    ]);
                }

                $statusRank = [
                    'new' => 0,
                    'confirmed' => 1,
                    'preparing' => 2,
                    'shipped' => 3,
                    'delivered' => 4,
                ];

                if ($currentStatus === 'cancelled' || !array_key_exists($currentStatus, $statusRank)) {
                    return response()->json([
                        'error' => 'InvalidStatusTransition',
                        'message' => 'لا يمكن تغيير حالة هذا الطلب بعد إلغائه أو بسبب حالة تشغيلية غير معروفة.',
                    ], 422);
                }

                if ($nextStatus === 'cancelled') {
                    if ($statusRank[$currentStatus] >= $statusRank['shipped']) {
                        return response()->json([
                            'error' => 'InvalidStatusTransition',
                            'message' => 'لا يمكن إلغاء طلب تم شحنه أو تسليمه. يجب تسجيل مرتجع مبيعات وإشعار دائن.',
                        ], 422);
                    }

                    $this->storefrontService->restoreOrderInventory($order);
                } else {
                    if ($statusRank[$nextStatus] < $statusRank[$currentStatus]) {
                        return response()->json([
                            'error' => 'InvalidStatusTransition',
                            'message' => 'لا يمكن إرجاع حالة الطلب إلى مرحلة تشغيلية سابقة.',
                        ], 422);
                    }

                    if ($statusRank[$nextStatus] >= $statusRank['shipped']
                        && $statusRank[$currentStatus] < $statusRank['shipped']) {
                        if ($order->payment_method === 'instapay' && $order->payment_status !== 'verified_paid') {
                            return response()->json([
                                'error' => 'UnverifiedPayment',
                                'message' => 'لا يمكن شحن أو تسليم طلب InstaPay قبل اعتماد وتأكيد التحويل البنكي من الإدارة.',
                            ], 422);
                        }

                        if (!$order->sales_order_id) {
                            throw new InvalidArgumentException('طلب المتجر غير مرتبط بأمر بيع ERP؛ لا يمكن شحنه قبل إصلاح الربط.');
                        }

                        // Shipment is the stock-issue boundary: consume the reservation through the
                        // canonical sales workflow, create the invoice, and write the immutable stock ledger.
                        $this->salesService->fulfillOrder((string) $order->sales_order_id);
                    }
                }

                $order->update(['status' => $nextStatus]);

                return response()->json([
                    'message' => 'تم تحديث حالة طلب الشراء بنجاح',
                    'order' => $order->fresh(['items', 'paymentReviewer']),
                ]);
            });
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'StorefrontOrderTransitionFailed',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }

    /**
     * مراجعة واعتماد/رفض تحويل InstaPay يدوياً بواسطة المدير أو المحاسب
     * لا يتم الاعتماد الآلي أبداً بمجرد رفع الإيصال، بل يلزم اعتماد بشري موثق
     */
    public function verifyPayment(Request $request, string $id): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $user = $request->user();
        if ($user && $user->role !== 'company_owner') {
            $allTenantBranchIds = \App\Models\Branch::where('tenant_id', $tenantId)->pluck('id')->all();
            if (!empty($allTenantBranchIds) && array_diff($allTenantBranchIds, $user->assignedBranchIds()) !== []) {
                return response()->json([
                    'error' => 'InsufficientBranchCoverage',
                    'message' => 'اعتماد تحويلات InstaPay وترحيلها محاسبيًا يتطلب صلاحية جميع فروع المنشأة.',
                ], 403);
            }
        }

        $isRejectRoute = str_ends_with($request->path(), '/reject');
        $isApproveRoute = str_ends_with($request->path(), '/approve');

        $approved = $isRejectRoute ? false : ($isApproveRoute ? true : (bool) $request->input('approved', false));

        $rules = [
            'approved' => 'nullable|boolean',
            'notes' => 'nullable|string|max:255',
        ];

        if (!$approved) {
            $rules['rejection_reason'] = 'required|string|min:3|max:255';
        } else {
            $rules['rejection_reason'] = 'nullable|string|max:255';
        }

        $validated = $request->validate($rules);

        // Check if $id belongs to a PaymentSubmission or a StoreOrder
        $submission = PaymentSubmission::withoutGlobalScopes()->where('tenant_id', $tenantId)->find($id);
        $orderId = $submission ? $submission->store_order_id : $id;
        if (!$orderId) {
            return response()->json(['error' => 'StoreOrderNotFound'], 404);
        }
        $this->scopeStoreOrdersToAssignedBranches(
            StoreOrder::where('tenant_id', $tenantId),
            $request
        )->findOrFail($orderId);

        try {
            $order = $this->storefrontService->verifyInstaPayPayment(
                $tenantId,
                $orderId,
                $request->user()->id,
                $approved,
                $validated['rejection_reason'] ?? $validated['notes'] ?? null
            );

            return response()->json([
                'message' => $approved
                    ? 'تم اعتماد تحويل InstaPay بنجاح وإصدار سند القبض المحاسبي وتوثيق العملية في سجل التدقيق'
                    : 'تم رفض تحويل InstaPay وتسجيل سبب الرفض بنجاح',
                'order' => $order,
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'InvalidPaymentVerification',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }

    /**
     * استعراض قائمة التحويلات البنكية المعلقة بانتظار المراجعة والتدقيق المالي
     */
    public function pendingPayments(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $user = $request->user();
        $branchIds = $user && $user->role !== 'company_owner' ? $user->assignedBranchIds() : null;
        $status = $request->query('status');
        $submissions = $this->storefrontService->getPendingPaymentSubmissions($tenantId, $branchIds, $status);

        return response()->json([
            'submissions' => $submissions,
            'data' => $submissions,
            'total_pending' => $submissions->whereIn('status', ['pending_review', 'pending_payment'])->count(),
        ]);
    }

    /**
     * تحديث إعدادات إنستاباي الخاصة بصاحب المصنع
     */
    public function updateInstaPaySettings(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $validated = $request->validate([
            'instapay_enabled' => 'nullable|boolean',
            'allow_instapay' => 'nullable|boolean',
            'instapay_identifier' => 'nullable|string|max:100',
            'instapay_display_name' => 'nullable|string|max:255',
            'instapay_instructions' => 'nullable|string',
            'instapay_account_verified' => 'nullable|boolean',
        ]);

        $settings = $this->storefrontService->updateInstaPaySettings($tenantId, $validated, $request->user()?->id);

        return response()->json([
            'message' => 'تم حفظ وتحديث إعدادات حساب InstaPay للمصنع بنجاح',
            'settings' => $settings,
        ]);
    }

    /**
     * رفع ملف إيصال تحويل InstaPay وحفظه في التخزين الخاص المشفر
     */
    public function uploadReceipt(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'receipt' => 'required|file|mimes:jpeg,png,jpg,webp,pdf|max:5120', // Max 5MB
            'order_number' => 'required|string|max:100',
            'customer_phone' => 'required|string|max:50',
            'instapay_reference' => 'nullable|string|max:100',
        ]);

        $tenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;

        // لا نقبل ملفاً إلا لطلب حقيقي بنظام InstaPay ومطابقة رقم الهاتف، حتى لا يصبح المسار العام مخزناً مجانياً للملفات.
        $order = $this->storefrontService->trackOrder($validated['order_number'], $validated['customer_phone'], $tenantId);
        if (!$order || $order->payment_method !== 'instapay' || in_array($order->status, ['cancelled', 'delivered'], true)) {
            return response()->json([
                'error' => 'OrderNotEligibleForReceipt',
                'message' => 'لم يتم العثور على طلب InstaPay مطابق لرقم الطلب والهاتف.',
            ], 404);
        }

        // حد أقصى لعدد الملفات لكل طلب
        $counterKey = 'receipt-uploads:' . $order->id;
        $count = (int) \Illuminate\Support\Facades\Cache::get($counterKey, 0);
        if ($count >= 5) {
            return response()->json([
                'error' => 'ReceiptUploadLimitReached',
                'message' => 'تم الوصول للحد الأقصى لعدد الإيصالات لهذا الطلب.',
            ], 429);
        }
        \Illuminate\Support\Facades\Cache::put($counterKey, $count + 1, now()->addDay());

        $file = $request->file('receipt');
        $tenantId = $order->tenant_id;

        $fileName = 'receipt_' . time() . '_' . bin2hex(random_bytes(6)) . '.' . $file->getClientOriginalExtension();
        $path = $file->storeAs("private/receipts/{$tenantId}", $fileName);

        // If instapay reference provided too, update submission directly
        if (!empty($validated['instapay_reference'])) {
            $this->storefrontService->submitCustomerReceipt(
                $validated['order_number'],
                $validated['customer_phone'],
                $validated['instapay_reference'],
                $path,
                $tenantId
            );
        }

        return response()->json([
            'success' => true,
            'message' => 'تم رفع ملف الإيصال بنجاح',
            'receipt_path' => $path,
            'original_name' => $file->getClientOriginalName(),
            'size' => $file->getSize(),
        ]);
    }

    /**
     * استعراض ملف الإيصال الخاص للمستخدمين المصرح لهم داخل المصنع
     */
    public function viewReceiptFile(Request $request, string $submissionId): \Symfony\Component\HttpFoundation\BinaryFileResponse|JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $submission = \App\Models\PaymentSubmission::where('tenant_id', $tenantId)->findOrFail($submissionId);
        if (!$submission->store_order_id) {
            return response()->json(['error' => 'StoreOrderNotFound'], 404);
        }
        $this->scopeStoreOrdersToAssignedBranches(
            StoreOrder::where('tenant_id', $tenantId),
            $request
        )->findOrFail($submission->store_order_id);

        if (!$submission->receipt_file_path || !\Illuminate\Support\Facades\Storage::exists($submission->receipt_file_path)) {
            return response()->json([
                'error' => 'ReceiptNotFound',
                'message' => 'ملف الإيصال غير متوفر على الخادم.',
            ], 404);
        }

        $fullPath = \Illuminate\Support\Facades\Storage::path($submission->receipt_file_path);
        return response()->file($fullPath);
    }

    /**
     * تتبع طلب الشراء للعملاء دون اشتراط تسجيل دخول
     */
    public function trackOrder(Request $request, ?string $tenantId = null): JsonResponse
    {
        $tenant = $this->domainResolver->resolveStorefrontTenant($request, $tenantId);
        $resolvedTenantId = $tenant?->id;

        $orderNumber = $request->query('order_number') ?: $request->input('order_number');
        $customerPhone = $request->query('customer_phone') ?: $request->input('customer_phone');

        if (!$orderNumber || !$customerPhone) {
            return response()->json([
                'error' => 'MissingTrackingParameters',
                'message' => 'يرجى إدخال رقم الطلب ورقم الهاتف المسجل لمتابعة حالة الشحنة.',
            ], 422);
        }

        $order = $this->storefrontService->trackOrder($orderNumber, $customerPhone, $resolvedTenantId);

        if (!$order) {
            return response()->json([
                'error' => 'OrderNotFound',
                'message' => 'لم نتمكن من العثور على طلب مطابق لرقم الطلب ورقم الهاتف المدخلين.',
            ], 404);
        }

        $settings = $this->storefrontService->getStoreDetails($order->tenant_id);

        return response()->json([
            'order' => [
                'id' => $order->id,
                'order_number' => $order->order_number,
                'status' => $order->status,
                'customer_name' => $order->customer_name,
                'shipping_address' => $order->shipping_address,
                'city' => $order->city,
                'payment_method' => $order->payment_method,
                'payment_status' => $order->payment_status,
                'payment_rejection_reason' => $order->payment_rejection_reason,
                'instapay_reference' => $order->instapay_reference,
                'instapay_receipt_url' => $order->instapay_receipt_url,
                'subtotal' => $order->subtotal,
                'shipping_fee' => $order->shipping_fee,
                'total_amount' => $order->total_amount,
                'created_at' => $order->created_at?->toIso8601String(),
                'items' => $order->items->map(fn($item) => [
                    'id' => $item->id,
                    'product_name' => $item->product_name ?: ($item->variant?->garmentModel?->name ?? 'منتج ملابس'),
                    'sku' => $item->sku ?: ($item->variant?->sku ?? ''),
                    'quantity' => $item->quantity,
                    'unit_price' => $item->unit_price,
                    'total_price' => $item->total_price,
                    'size' => $item->variant?->size?->name,
                    'color' => $item->variant?->color?->name,
                ]),
            ],
            'store_info' => [
                'store_name' => $settings['store_settings']->store_name ?? 'Garment Store',
                'currency' => $order->tenant?->currency ?? 'EGP',
                'instapay_identifier' => $settings['store_settings']->instapay_identifier ?? ($settings['store_settings']->instapay_handle ?? ''),
                'instapay_display_name' => $settings['store_settings']->instapay_display_name ?? ($settings['store_settings']->instapay_account_name ?? ''),
                'instapay_account_name' => $settings['store_settings']->instapay_account_name ?? '',
                'instapay_handle' => $settings['store_settings']->instapay_handle ?? '',
                'instapay_instructions' => $settings['store_settings']->instapay_instructions ?? '',
                'contact_whatsapp' => $settings['store_settings']->contact_whatsapp ?? '',
            ],
        ]);
    }

    /**
     * رفع أو تحديث إيصال/مرجع تحويل InstaPay من طرف العميل
     */
    public function submitReceipt(Request $request, ?string $tenantId = null): JsonResponse
    {
        $tenant = $this->domainResolver->resolveStorefrontTenant($request, $tenantId);
        $resolvedTenantId = $tenant?->id;

        $validated = $request->validate([
            'order_number' => 'required|string|max:100',
            'customer_phone' => 'required|string|max:50',
            'instapay_reference' => 'required|string|max:100',
            'instapay_receipt_url' => ['nullable','string','max:2048','regex:/^https:\/\/[^\s]+$/i'],
        ]);

        try {
            $order = $this->storefrontService->submitCustomerReceipt(
                $validated['order_number'],
                $validated['customer_phone'],
                $validated['instapay_reference'],
                $validated['instapay_receipt_url'] ?? null,
                $resolvedTenantId
            );

            return response()->json([
                'message' => 'تم استلام بيانات التحويل بنجاح، وسيقوم فريق المراجعة بتأكيد الطلب وشحنه.',
                'order' => [
                    'order_number' => $order->order_number,
                    'status' => $order->status,
                    'payment_method' => $order->payment_method,
                    'payment_status' => $order->payment_status,
                    'instapay_reference' => $order->instapay_reference,
                    'instapay_receipt_url' => $order->instapay_receipt_url,
                ],
            ]);
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'error' => 'InvalidReceiptSubmission',
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }
    /**
     * رفع ملف وسائط (بنر، شعار، صورة قسم) لمكتبة وسائط المتجر
     */
    public function uploadMedia(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $request->validate([
            'file' => 'required_without:image|file|image|mimes:jpeg,png,jpg,webp|max:5120',
            'image' => 'required_without:file|file|image|mimes:jpeg,png,jpg,webp|max:5120',
            'title' => 'nullable|string|max:255',
            'category' => 'nullable|string|in:banner,logo,category,general',
        ]);

        $file = $request->file('file') ?: $request->file('image');
        $extension = $file->getClientOriginalExtension() ?: 'webp';
        $safeName = 'media_' . date('Ymd_His') . '_' . Str::random(8) . '.' . strtolower($extension);

        $path = $file->storeAs("storefront/{$tenantId}", $safeName, 'public');
        $publicUrl = "/storage/{$path}";

        $dimensions = @getimagesize($file->getRealPath());
        $width = $dimensions ? (int) $dimensions[0] : null;
        $height = $dimensions ? (int) $dimensions[1] : null;

        $mediaItem = [
            'id' => 'med_' . Str::random(10),
            'url' => $publicUrl,
            'path' => $path,
            'filename' => $safeName,
            'original_name' => $file->getClientOriginalName(),
            'size' => $file->getSize(),
            'mime_type' => $file->getMimeType(),
            'width' => $width,
            'height' => $height,
            'category' => $request->input('category', 'general'),
            'title' => $request->input('title', pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)),
            'created_at' => now()->toISOString(),
        ];

        // حفظ في مكتبة وسائط المتجر داخل إعدادات المستأجر
        $settings = TenantStoreSetting::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if ($settings) {
            $config = $settings->theme_config ?? [];
            $mediaList = $config['media_library'] ?? [];
            array_unshift($mediaList, $mediaItem);
            $config['media_library'] = array_slice($mediaList, 0, 100);
            $settings->update(['theme_config' => $config]);
        }

        return response()->json([
            'message' => 'تم رفع الصورة بنجاح إلى مكتبة وسائط المتجر',
            'media' => $mediaItem,
        ], 201);
    }

    /**
     * رفع ملفات متعددة دفعة واحدة إلى مكتبة الوسائط
     */
    public function uploadMultipleMedia(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $request->validate([
            'files' => 'required|array|min:1|max:10',
            'files.*' => 'file|image|mimes:jpeg,png,jpg,webp|max:5120',
            'category' => 'nullable|string|in:banner,logo,category,general',
        ]);

        $category = $request->input('category', 'general');
        $uploaded = [];

        foreach ($request->file('files') as $file) {
            $extension = $file->getClientOriginalExtension() ?: 'webp';
            $safeName = 'media_' . date('Ymd_His') . '_' . Str::random(8) . '.' . strtolower($extension);

            $path = $file->storeAs("storefront/{$tenantId}", $safeName, 'public');
            $publicUrl = "/storage/{$path}";

            $dimensions = @getimagesize($file->getRealPath());
            $width = $dimensions ? (int) $dimensions[0] : null;
            $height = $dimensions ? (int) $dimensions[1] : null;

            $uploaded[] = [
                'id' => 'med_' . Str::random(10),
                'url' => $publicUrl,
                'path' => $path,
                'filename' => $safeName,
                'original_name' => $file->getClientOriginalName(),
                'size' => $file->getSize(),
                'mime_type' => $file->getMimeType(),
                'width' => $width,
                'height' => $height,
                'category' => $category,
                'title' => pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME),
                'created_at' => now()->toISOString(),
            ];
        }

        $settings = TenantStoreSetting::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        if ($settings) {
            $config = $settings->theme_config ?? [];
            $mediaList = $config['media_library'] ?? [];
            $mediaList = array_merge($uploaded, $mediaList);
            $config['media_library'] = array_slice($mediaList, 0, 100);
            $settings->update(['theme_config' => $config]);
        }

        return response()->json([
            'message' => 'تم رفع ' . count($uploaded) . ' صورة بنجاح إلى مكتبة وسائط المتجر',
            'media' => $uploaded,
        ], 201);
    }

    /**
     * استيراد صورة من رابط خارجي أو Pinterest وحفظها في مكتبة الوسائط
     */
    public function importMediaFromUrl(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');

        $request->validate([
            'url' => 'required|string|url|max:2048',
            'title' => 'nullable|string|max:255',
            'category' => 'nullable|string|in:banner,logo,category,general',
        ]);

        $url = trim((string) $request->input('url'));
        $targetImageUrl = $url;

        // إذا كان الرابط من Pinterest (رابط مختصر أو صفحة دبوس)، استخراج رابط الصورة الأصلي
        if ($this->isPinterestUrl($url)) {
            try {
                $page = SafeRemoteFetch::fetch($url, 15);
                $html = $page['content'];
                preg_match_all('/https:\/\/i\.pinimg\.com\/(originals|736x)\/([a-zA-Z0-9_\-\.\/]+\.(jpg|jpeg|png|webp))/i', $html, $matches);

                if (!empty($matches[0])) {
                    $candidates = array_filter($matches[0], function ($link) {
                        return !str_contains($link, 'd5/3b/01') && !str_contains($link, 'button') && !str_contains($link, 'icon');
                    });
                    if (empty($candidates)) {
                        $candidates = $matches[0];
                    }
                    $counts = array_count_values($candidates);
                    arsort($counts);
                    $bestImage = array_key_first($counts);
                    $targetImageUrl = str_replace('/736x/', '/originals/', $bestImage);
                }
            } catch (\Throwable $e) {
                // المتابعة بالرابط الأصلي في حال تعذر التتبع
                Log::warning('Pinterest media import fallback to original url', ['error' => \App\Support\SafeExceptionMessage::for($e)]);
            }
        }

        try {
            // جلب آمن: http/https عام فقط، بدون عناوين داخلية، مع التحقق من SSL وحد للحجم والتحويلات
            $image = SafeRemoteFetch::fetch($targetImageUrl, 20);
            $content = $image['content'];
            $mime = $image['mime'];

            // SVG مرفوض نهائياً: يحمل سكربتات ويعمل XSS عند تقديمه من نفس النطاق
            $allowedMimes = [
                'image/jpeg' => 'jpg',
                'image/png' => 'png',
                'image/webp' => 'webp',
                'image/gif' => 'gif',
            ];

            if (!isset($allowedMimes[$mime])) {
                return response()->json([
                    'message' => 'الرابط المطلوب لا يشير إلى ملف صورة صالح. نوع الملف المكتشف: ' . $mime,
                ], 422);
            }

            // تأكيد أن البايتات نفسها صورة حقيقية وليست ملفاً متنكراً
            if (@getimagesizefromstring($content) === false) {
                return response()->json([
                    'message' => 'الرابط المطلوب لا يشير إلى ملف صورة صالح.',
                ], 422);
            }

            $ext = $allowedMimes[$mime];
            $safeName = 'media_' . date('Ymd_His') . '_' . \Illuminate\Support\Str::random(8) . '.' . $ext;
            $path = "storefront/{$tenantId}/{$safeName}";

            \Illuminate\Support\Facades\Storage::disk('public')->put($path, $content);
            $publicUrl = "/storage/{$path}";

            $dimensions = @getimagesizefromstring($content);
            $width = $dimensions ? (int) $dimensions[0] : null;
            $height = $dimensions ? (int) $dimensions[1] : null;

            $defaultTitle = $request->input('title') ?: pathinfo(parse_url($image['url'], PHP_URL_PATH) ?? '', PATHINFO_FILENAME);
            if (empty($defaultTitle) || strlen($defaultTitle) > 100) {
                $defaultTitle = 'Imported Media ' . date('Y-m-d H:i');
            }

            $mediaItem = [
                'id' => 'med_' . \Illuminate\Support\Str::random(10),
                'url' => $publicUrl,
                'path' => $path,
                'filename' => $safeName,
                'original_name' => basename(parse_url($image['url'], PHP_URL_PATH) ?? '') ?: $safeName,
                'size' => strlen($content),
                'mime_type' => $mime,
                'width' => $width,
                'height' => $height,
                'category' => $request->input('category', 'general'),
                'title' => $defaultTitle,
                'created_at' => now()->toISOString(),
            ];

            $settings = \App\Models\TenantStoreSetting::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
            if ($settings) {
                $config = $settings->theme_config ?? [];
                $mediaList = $config['media_library'] ?? [];
                array_unshift($mediaList, $mediaItem);
                $config['media_library'] = array_slice($mediaList, 0, 100);
                $settings->update(['theme_config' => $config]);
            }

            return response()->json([
                'message' => 'تم استيراد الصورة بنجاح وتخزينها في مكتبة الوسائط',
                'media' => $mediaItem,
            ], 201);
        } catch (\RuntimeException $e) {
            return response()->json([
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        } catch (\Throwable $e) {
            Log::error('Storefront media import failed', ['error' => \App\Support\SafeExceptionMessage::for($e)]);

            return response()->json([
                'message' => 'حدث خطأ أثناء تحميل واستيراد الصورة.',
            ], 500);
        }
    }

    private function isPinterestUrl(string $url): bool
    {
        $host = strtolower((string) parse_url($url, PHP_URL_HOST));
        if ($host === '') {
            return false;
        }

        return $host === 'pin.it'
            || str_ends_with($host, '.pin.it')
            || $host === 'pinterest.com'
            || str_ends_with($host, '.pinterest.com')
            || (bool) preg_match('/^pinterest\.[a-z.]+$/', $host);
    }

    /**
     * استعراض مكتبة وسائط المتجر
     */
    public function listMedia(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $settings = TenantStoreSetting::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();
        $mediaList = $settings->theme_config['media_library'] ?? [];

        return response()->json([
            'media' => $mediaList,
        ]);
    }

    /**
     * حذف صورة من مكتبة الوسائط مع التحقق من عدم استخدامها
     */
    public function deleteMedia(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $path = $request->input('path');
        $url = $request->input('url');

        if (!$path && $url) {
            $path = str_replace('/storage/', '', $url);
        }

        if (!$path || !str_starts_with($path, "storefront/{$tenantId}/")) {
            return response()->json([
                'error' => 'InvalidPath',
                'message' => 'مسار الملف غير صالح أو لا يتبع هذا المتجر.',
            ], 422);
        }

        $settings = TenantStoreSetting::withoutGlobalScopes()->where('tenant_id', $tenantId)->first();

        // التحقق من الاستخدام إذا لم يتم طلب الحذف القسري (force)
        if ($settings && !$request->boolean('force')) {
            $configsToCheck = array_filter([$settings->theme_config, $settings->draft_theme_config]);
            $isUsed = false;
            $usedIn = [];

            foreach ($configsToCheck as $cfg) {
                if (empty($cfg)) continue;
                $logo = $cfg['logo_url'] ?? '';
                $heroDesk = $cfg['hero_banner']['desktop_image'] ?? '';
                $heroMob = $cfg['hero_banner']['mobile_image'] ?? '';
                $promos = $cfg['promo_banners'] ?? [];

                if ((!empty($logo) && str_contains($logo, $path)) || ($url && !empty($logo) && str_contains($logo, $url))) {
                    $isUsed = true;
                    $usedIn[] = 'شعار المتجر (Store Logo)';
                }
                if ((!empty($heroDesk) && str_contains($heroDesk, $path)) || ($url && !empty($heroDesk) && str_contains($heroDesk, $url))) {
                    $isUsed = true;
                    $usedIn[] = 'بانر المتجر للديسكتوب (Desktop Hero)';
                }
                if ((!empty($heroMob) && str_contains($heroMob, $path)) || ($url && !empty($heroMob) && str_contains($heroMob, $url))) {
                    $isUsed = true;
                    $usedIn[] = 'بانر المتجر للموبايل (Mobile Hero)';
                }
                foreach ($promos as $promo) {
                    $pImg = $promo['image_url'] ?? $promo['image'] ?? '';
                    if ((!empty($pImg) && str_contains($pImg, $path)) || ($url && !empty($pImg) && str_contains($pImg, $url))) {
                        $isUsed = true;
                        $usedIn[] = 'بانر ترويجي: ' . ($promo['title'] ?? 'عرض');
                    }
                }
            }

            if ($isUsed) {
                return response()->json([
                    'error' => 'MediaInUse',
                    'message' => 'هذه الصورة قيد الاستخدام حالياً في: ' . implode('، ', array_unique($usedIn)) . '. يرجى استبدالها أولاً أو تأكيد الحذف القسري.',
                    'used_in' => array_values(array_unique($usedIn)),
                ], 422);
            }
        }

        if (Storage::disk('public')->exists($path)) {
            Storage::disk('public')->delete($path);
        }

        // حذف من القائمة
        if ($settings) {
            $config = $settings->theme_config ?? [];
            $mediaList = $config['media_library'] ?? [];
            $config['media_library'] = array_values(array_filter($mediaList, function ($m) use ($path) {
                return ($m['path'] ?? '') !== $path;
            }));
            $settings->update(['theme_config' => $config]);
        }

        return response()->json([
            'message' => 'تم حذف الصورة من مكتبة الوسائط بنجاح',
        ]);
    }

    private function scopeStoreOrdersToAssignedBranches($query, ?Request $request = null)
    {
        $user = ($request ?? request())->user();
        if (!$user || !$user->shouldEnforceBranchScope()) {
            return $query;
        }

        $branchIds = $user->assignedBranchIds();

        return $query->where(function ($q) use ($branchIds) {
            $q->whereNull('sales_order_id')
                ->orWhereHas('salesOrder.warehouse', fn ($warehouseQuery) => $warehouseQuery->whereIn('branch_id', $branchIds));
        });
    }


}

