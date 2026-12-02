<?php

namespace App\Services;

use App\Support\DocumentNumber;
use App\Models\Customer;
use App\Models\JobOrder;
use App\Models\MarketplaceCommission;
use App\Models\MarketplaceCommissionSubmission;
use App\Models\Rfq;
use App\Models\RfqBid;
use App\Models\Tenant;
use App\Models\WorkshopProfile;
use App\Models\WorkshopReview;
use Carbon\Carbon;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use InvalidArgumentException;

class WaslatWorshService
{
    public function __construct(
        protected SubscriptionUsageService $subscriptionService,
        protected SubcontractingService $subcontractingService
    ) {}

    /**
     * تسجيل أو تحديث ملف تعريف ورشة/مشغل في المنصة
     */
    public function createWorkshopProfile(array $data): WorkshopProfile
    {
        return DB::transaction(function () use ($data) {
            return WorkshopProfile::create([
                'tenant_id' => $data['tenant_id'] ?? (app()->bound('current_tenant_id') ? app('current_tenant_id') : null),
                'workshop_name' => $data['workshop_name'],
                'specialty_type' => $data['specialty_type'] ?? 'full_cmt',
                'active_machines_count' => (int) ($data['active_machines_count'] ?? 10),
                'daily_capacity_pieces' => (int) ($data['daily_capacity_pieces'] ?? 200),
                'governorate' => $data['governorate'] ?? 'القاهرة',
                'city' => $data['city'] ?? null,
                'address' => $data['address'] ?? null,
                'phone' => $data['phone'],
                'contact_person' => $data['contact_person'],
                'is_verified' => $data['is_verified'] ?? true,
                'rating_average' => 5.00,
                'completed_jobs_count' => 0,
            ]);
        });
    }

    /**
     * استعراض دليل الورش ومقدمي الطاقة الإنتاجية
     */
    public function listWorkshops(array $filters = [], int $perPage = 15): LengthAwarePaginator
    {
        $query = WorkshopProfile::query()->with('tenant');

        if (!empty($filters['specialty_type'])) {
            $query->where('specialty_type', $filters['specialty_type']);
        }

        if (!empty($filters['governorate'])) {
            $query->where('governorate', $filters['governorate']);
        }

        if (!empty($filters['search'])) {
            $s = $filters['search'];
            $query->where(function ($q) use ($s) {
                $q->where('workshop_name', 'like', "%{$s}%")
                  ->orWhere('contact_person', 'like', "%{$s}%")
                  ->orWhere('city', 'like', "%{$s}%");
            });
        }

        return $query->latest()->paginate($perPage);
    }

    /**
     * التحقق من اتساق تفصيل المقاسات والألوان مع إجمالي كمية الطلب
     */
    public function validateBreakdownConsistency(int $totalQuantity, ?array $productionDetails): void
    {
        if (!$productionDetails) {
            return;
        }

        // 1. التحقق من تفصيل المقاسات
        if (!empty($productionDetails['size_breakdown']) && is_array($productionDetails['size_breakdown'])) {
            $sumSizes = 0;
            foreach ($productionDetails['size_breakdown'] as $item) {
                if (is_array($item) && isset($item['quantity'])) {
                    $sumSizes += (int) $item['quantity'];
                } elseif (is_numeric($item)) {
                    $sumSizes += (int) $item;
                }
            }

            if ($sumSizes > 0 && $sumSizes !== $totalQuantity) {
                throw new InvalidArgumentException("مجموع كميات تفصيل المقاسات ({$sumSizes}) لا يطابق إجمالي كمية الطلب الإجمالية ({$totalQuantity}).");
            }
        }

        // 2. التحقق من تفصيل الألوان
        if (!empty($productionDetails['color_breakdown']) && is_array($productionDetails['color_breakdown'])) {
            $sumColors = 0;
            foreach ($productionDetails['color_breakdown'] as $item) {
                if (is_array($item) && isset($item['quantity'])) {
                    $sumColors += (int) $item['quantity'];
                } elseif (is_numeric($item)) {
                    $sumColors += (int) $item;
                }
            }

            if ($sumColors > 0 && $sumColors !== $totalQuantity) {
                throw new InvalidArgumentException("مجموع كميات تفصيل الألوان ({$sumColors}) لا يطابق إجمالي كمية الطلب الإجمالية ({$totalQuantity}).");
            }
        }
    }

    /**
     * إنشاء طلب قص وتشغيل للغير جديد (Stage C: Request Creation)
     */
    public function createRfq(string $tenantId, array $data): Rfq
    {
        app()->instance('current_tenant_id', $tenantId);

        $targetQuantity = (int) $data['target_quantity'];
        $productionDetails = $data['production_details'] ?? null;
        $this->validateBreakdownConsistency($targetQuantity, $productionDetails);

        if (isset($data['publish']) && $data['publish'] === false) {
            $isPublished = false;
            $status = 'draft';
        } elseif (($data['status'] ?? null) === 'draft') {
            $isPublished = false;
            $status = 'draft';
        } elseif (!empty($data['publish']) || in_array($data['status'] ?? '', ['published'], true)) {
            $isPublished = true;
            $status = 'published';
        } elseif (($data['status'] ?? null) === 'open') {
            $isPublished = true;
            $status = 'open';
        } else {
            // السلوك التوافقي الافتراضي للطلبات العامة: مفتوح للعروض
            $isPublished = true;
            $status = 'open';
        }

        // إذا كان الطلب سينشر فورياً
        if ($isPublished) {
            $this->assertTenantNotRestricted($tenantId, 'create_rfq');

            $requesterSub = \App\Models\MarketplaceRequesterSubscription::where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->first();

            if ($requesterSub) {
                if ($requesterSub->isExpired() || ($requesterSub->allowed_rfq_count - $requesterSub->consumed_rfq_count) <= 0) {
                    throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'نفد رصيد طلبات القص المتاح في باقتك الحالية (WASLAT_WORSH_QUOTA_EXHAUSTED).');
                }
            } else {
                $entitlement = $this->subscriptionService->hasFeatureEntitlement($tenantId, 'waslat_worsh_marketplace');
                if (!$entitlement['allowed']) {
                    throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'نشر طلبات القص يتطلب اشتراكاً نشطاً في باقة طلبات وصلة ورش أو باقة Enterprise.');
                }
            }
        }

        return DB::transaction(function () use ($tenantId, $data, $targetQuantity, $status, $isPublished) {
            $year = date('Y');
            $count = Rfq::withoutGlobalScopes()->where('tenant_id', $tenantId)->count() + 1;
            $rfqNumber = 'RFQ-' . $year . '-' . str_pad((string) $count, 4, '0', STR_PAD_LEFT);

            // خصم الحصة فورياً إذا تم النشر المباشر
            if ($isPublished) {
                $requesterSub = \App\Models\MarketplaceRequesterSubscription::where('tenant_id', $tenantId)
                    ->where('status', 'active')
                    ->lockForUpdate()
                    ->first();

                if ($requesterSub) {
                    $requesterSub->increment('consumed_rfq_count');
                }
            }

            $isPublished = in_array($status, ['published', 'open'], true);

            $rfq = Rfq::create([
                'tenant_id' => $tenantId,
                'rfq_number' => $rfqNumber,
                'title' => $data['title'],
                'model_name' => $data['model_name'] ?? null,
                'garment_model_id' => $data['garment_model_id'] ?? null,
                'garment_category' => $data['garment_category'] ?? null,
                'service_type' => $data['service_type'] ?? 'cutting',
                'priority' => $data['priority'] ?? 'normal',
                'specifications' => $data['specifications'] ?? '',
                'target_quantity' => $targetQuantity,
                'expected_delivery_date' => $data['expected_delivery_date'],
                'max_budget_per_piece' => isset($data['max_budget_per_piece']) ? (float) $data['max_budget_per_piece'] : null,
                'fabric_responsibility' => $data['fabric_responsibility'] ?? 'seeker_provided',
                'fabric_details' => $data['fabric_details'] ?? null,
                'production_details' => $data['production_details'] ?? null,
                'logistics' => $data['logistics'] ?? null,
                'attachments' => $data['attachments'] ?? [],
                'status' => $status,
                'published_at' => $isPublished ? now() : null,
                'terms_accepted_at' => $isPublished ? now() : null,
                'terms_version' => $isPublished ? ($data['terms_version'] ?? 'v1.0') : null,
            ]);

            if ($isPublished) {
                $this->subscriptionService->recordUsage(
                    $tenantId,
                    'marketplace_bids',
                    1,
                    'RFQ-' . $rfq->id,
                    'Rfq',
                    $rfq->id
                );
            }

            return $rfq->load(['tenant', 'garmentModel']);
        });
    }

    /**
     * تعديل مسودة طلب قص (Update Draft RFQ)
     */
    public function updateRfq(string $rfqId, string $tenantId, array $data): Rfq
    {
        app()->instance('current_tenant_id', $tenantId);

        $rfq = Rfq::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($rfqId);

        if ($rfq->status !== 'draft') {
            throw new InvalidArgumentException('لا يمكن تعديل تفاصيل طلب بعد نشره في السوق الصناعي لحماية موثوقية عروض الأسعار.');
        }

        $targetQuantity = isset($data['target_quantity']) ? (int) $data['target_quantity'] : $rfq->target_quantity;
        $productionDetails = $data['production_details'] ?? $rfq->production_details;
        $this->validateBreakdownConsistency($targetQuantity, $productionDetails);

        $rfq->fill([
            'title' => $data['title'] ?? $rfq->title,
            'model_name' => array_key_exists('model_name', $data) ? $data['model_name'] : $rfq->model_name,
            'garment_model_id' => array_key_exists('garment_model_id', $data) ? $data['garment_model_id'] : $rfq->garment_model_id,
            'garment_category' => array_key_exists('garment_category', $data) ? $data['garment_category'] : $rfq->garment_category,
            'service_type' => $data['service_type'] ?? $rfq->service_type,
            'priority' => $data['priority'] ?? $rfq->priority,
            'specifications' => $data['specifications'] ?? $rfq->specifications,
            'target_quantity' => $targetQuantity,
            'expected_delivery_date' => $data['expected_delivery_date'] ?? $rfq->expected_delivery_date,
            'max_budget_per_piece' => array_key_exists('max_budget_per_piece', $data) ? (float) $data['max_budget_per_piece'] : $rfq->max_budget_per_piece,
            'fabric_responsibility' => $data['fabric_responsibility'] ?? $rfq->fabric_responsibility,
            'fabric_details' => $data['fabric_details'] ?? $rfq->fabric_details,
            'production_details' => $productionDetails,
            'logistics' => $data['logistics'] ?? $rfq->logistics,
        ]);

        $rfq->save();

        return $rfq->load(['tenant', 'garmentModel']);
    }

    /**
     * نشر طلب القص رسمياً في السوق الصناعي (Publish Draft RFQ - Concurrency Safe & Quota Gated)
     */
    public function publishRfq(string $rfqId, string $tenantId, array $options = []): Rfq
    {
        app()->instance('current_tenant_id', $tenantId);

        return DB::transaction(function () use ($rfqId, $tenantId, $options) {
            $rfq = Rfq::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($rfqId);

            // تحقق السلوك اللا تكراري (Idempotency): إذا كان الطلب منشوراً مسبقاً، يتم إرجاعه دون خصم جديد
            if (in_array($rfq->status, ['published', 'open'], true)) {
                return $rfq->load(['tenant', 'garmentModel']);
            }

            if ($rfq->status !== 'draft') {
                throw new InvalidArgumentException("لا يمكن نشر الطلب في حالته الحالية ({$rfq->status}).");
            }

            // التحقق الإلزامي من اتساق الكميات قبل النشر
            $this->validateBreakdownConsistency($rfq->target_quantity, $rfq->production_details);

            // 1. فحص واستهلاك حصة باقة طالب الخدمة المستقلة مع قفل الصف التزامني (Row Lock)
            $requesterSub = \App\Models\MarketplaceRequesterSubscription::where('tenant_id', $tenantId)
                ->where('status', 'active')
                ->lockForUpdate()
                ->first();

            if ($requesterSub) {
                if ($requesterSub->isExpired()) {
                    throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'انتهت صلاحية باقة طلبات القص الحالية. يرجى تجديد الاشتراك.');
                }

                $remaining = $requesterSub->allowed_rfq_count - $requesterSub->consumed_rfq_count;
                if ($remaining <= 0) {
                    throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'نفد رصيد طلبات القص المتاح في باقتك الحالية (WASLAT_WORSH_QUOTA_EXHAUSTED).');
                }

                // خصم الحصة ذرياً
                $requesterSub->increment('consumed_rfq_count');
            } else {
                // فحص استحقاق باقة Enterprise لمصانع الـ ERP
                $entitlement = $this->subscriptionService->hasFeatureEntitlement($tenantId, 'waslat_worsh_marketplace');
                if (!$entitlement['allowed']) {
                    throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'نشر طلبات القص يتطلب اشتراكاً نشطاً في باقة طلبات وصلة ورش أو باقة Enterprise.');
                }

                // تسجيل استهلاك الحصة للمصنع
                $this->subscriptionService->recordUsage(
                    $tenantId,
                    'marketplace_bids',
                    1,
                    'RFQ-' . $rfq->id,
                    'Rfq',
                    $rfq->id
                );
            }

            $rfq->status = 'published';
            $rfq->published_at = now();
            $rfq->terms_accepted_at = now();
            $rfq->terms_version = $options['terms_version'] ?? 'v1.0';
            $rfq->save();

            return $rfq->load(['tenant', 'garmentModel']);
        });
    }

    /**
     * إلغاء طلب القص (Cancel RFQ)
     */
    public function cancelRfq(string $rfqId, string $tenantId, ?string $reason = null): Rfq
    {
        app()->instance('current_tenant_id', $tenantId);

        $rfq = Rfq::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($rfqId);

        if (!in_array($rfq->status, ['draft', 'published', 'open'], true)) {
            throw new InvalidArgumentException("لا يمكن إلغاء الطلب وهو في حالة ({$rfq->status}).");
        }

        $rfq->status = 'cancelled';
        $rfq->save();

        return $rfq;
    }

    /**
     * رفع ملف فني مرفق لطلب القص (Secure Private Attachment Upload)
     */
    public function uploadAttachment(string $rfqId, string $tenantId, UploadedFile $file, string $fileType = 'tech_spec'): array
    {
        app()->instance('current_tenant_id', $tenantId);

        $rfq = Rfq::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($rfqId);

        if (!in_array($rfq->status, ['draft', 'published', 'open'], true)) {
            throw new InvalidArgumentException('لا يمكن إضافة مرفقات إلا لطلبات المسودة أو المنشورة قيد استقبال العروض.');
        }

        $allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'pdf', 'zip', 'dxf', 'plt', 'iso', 'doc', 'docx', 'txt', 'csv'];
        $ext = strtolower($file->getClientOriginalExtension());
        if (!in_array($ext, $allowedExtensions, true)) {
            throw new InvalidArgumentException("نوع الملف غير مصرح به ({$ext}). الصيغ المسموحة: " . implode(', ', $allowedExtensions));
        }

        // The extension is client-controlled: for types we can sniff, the real content must match it.
        $sniffed = (string) $file->getMimeType();
        $expectedMimes = [
            'jpg' => ['image/jpeg'], 'jpeg' => ['image/jpeg'], 'png' => ['image/png'],
            'webp' => ['image/webp'], 'pdf' => ['application/pdf'], 'zip' => ['application/zip', 'application/x-zip-compressed'],
        ];
        if (isset($expectedMimes[$ext]) && !in_array($sniffed, $expectedMimes[$ext], true)) {
            throw new InvalidArgumentException('محتوى الملف لا يطابق امتداده.');
        }

        // الحجم الأقصى 10 ميجابايت
        if ($file->getSize() > 10 * 1024 * 1024) {
            throw new InvalidArgumentException('حجم الملف يتجاوز الحد الأقصى المسموح (10 ميجابايت).');
        }

        $attachmentId = (string) Str::uuid();
        $safeFileName = "{$attachmentId}.{$ext}";
        $storageDir = "private/waslat_worsh/{$tenantId}/rfqs/{$rfqId}";
        $path = $file->storeAs($storageDir, $safeFileName, 'local');

        $attachment = [
            'id' => $attachmentId,
            'name' => $file->getClientOriginalName(),
            'file_name' => $file->getClientOriginalName(),
            'file_type' => $fileType,
            'mime_type' => $file->getMimeType(),
            'file_size' => $file->getSize(),
            'storage_path' => $path,
            'uploaded_at' => now()->toIso8601String(),
        ];

        $existing = is_array($rfq->attachments) ? $rfq->attachments : [];
        $existing[] = $attachment;
        $rfq->attachments = $existing;
        $rfq->save();

        // إرجاع بيانات المرفق مع حجب مسار التخزين الداخلي للأمان
        unset($attachment['storage_path']);
        return $attachment;
    }

    /**
     * حذف مرفق من مسودة طلب القص
     */
    public function deleteAttachment(string $rfqId, string $attachmentId, string $tenantId): Rfq
    {
        app()->instance('current_tenant_id', $tenantId);

        $rfq = Rfq::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->findOrFail($rfqId);

        if (!in_array($rfq->status, ['draft', 'published', 'open'], true)) {
            throw new InvalidArgumentException('لا يمكن حذف مرفقات لطلب ملغي أو منجز.');
        }

        $attachments = is_array($rfq->attachments) ? $rfq->attachments : [];
        $updated = [];
        $deleted = false;

        foreach ($attachments as $att) {
            if ($att['id'] === $attachmentId) {
                if (!empty($att['storage_path']) && Storage::disk('local')->exists($att['storage_path'])) {
                    Storage::disk('local')->delete($att['storage_path']);
                }
                $deleted = true;
            } else {
                $updated[] = $att;
            }
        }

        if (!$deleted) {
            throw new InvalidArgumentException('المرفق المطلوب حذفه غير موجود.');
        }

        $rfq->attachments = $updated;
        $rfq->save();

        return $rfq;
    }

    /**
     * الحصول على المسار الفعلي لتحميل المرفق مع التحقق الصارم من الصلاحيات
     */
    public function getAttachmentForDownload(string $rfqId, string $attachmentId, string $requestingTenantId, bool $isPlatformAdmin = false): array
    {
        $rfq = Rfq::withoutGlobalScopes()->findOrFail($rfqId);

        // إذا لم يكن مسؤول المنصة المركزي
        if (!$isPlatformAdmin) {
            // صاحب الطلب يملك حق الوصول دائماً
            if ($rfq->tenant_id !== $requestingTenantId) {
                // مزود الخدمة يمكنه الوصول فقط إذا كان الطلب منشوراً
                if (!in_array($rfq->status, ['published', 'open'], true)) {
                    throw new InvalidArgumentException('غير مصرح بالوصول إلى مرفقات هذا الطلب.');
                }
            }
        }

        $attachments = is_array($rfq->attachments) ? $rfq->attachments : [];
        $target = null;
        foreach ($attachments as $att) {
            if ($att['id'] === $attachmentId) {
                $target = $att;
                break;
            }
        }

        if (!$target || empty($target['storage_path']) || !Storage::disk('local')->exists($target['storage_path'])) {
            throw new InvalidArgumentException('الملف المرفق غير موجود على الخادم.');
        }

        return [
            'full_path' => Storage::disk('local')->path($target['storage_path']),
            'storage_path' => $target['storage_path'],
            'mime_type' => $target['mime_type'] ?? 'application/octet-stream',
            'filename' => $target['file_name'] ?? $target['name'] ?? 'attachment',
        ];
    }

    /**
     * حجب وتطهير البيانات الحساسة (عناوين، هواتف) عند عرض الطلب لمقدمي الخدمة في السوق
     */
    public function maskPrivateDetails(Rfq $rfq, ?string $requestingTenantId = null): array
    {
        $data = $rfq->toArray();

        if (!empty($data['expected_delivery_date'])) {
            $data['expected_delivery_date'] = substr((string) $data['expected_delivery_date'], 0, 10);
        }

        // إخفاء مسار التخزين الداخلي من كافة المرفقات في كل الحالات
        if (!empty($data['attachments']) && is_array($data['attachments'])) {
            foreach ($data['attachments'] as &$att) {
                unset($att['storage_path']);
            }
        }

        $isOwner = $requestingTenantId && $rfq->tenant_id === $requestingTenantId;
        $data['is_owner'] = (bool) $isOwner;

        // إذا كان المتصفح ليس صاحب الطلب (مثلاً ورشة تتصفح السوق)
        if (!$isOwner) {
            // حجب العناوين الدقيقة للالتقاط والتسليم وإبقاء المحافظة والمدينة فقط
            if (!empty($data['logistics']) && is_array($data['logistics'])) {
                $data['logistics']['pickup_address_private'] = null;
                $data['logistics']['delivery_address_private'] = null;
                $data['logistics']['pickup_contact_phone'] = null;
                $data['logistics']['delivery_contact_phone'] = null;
            }

            // حجب الهاتف واسم المسؤول في بيانات التنت
            if (!empty($data['tenant']) && is_array($data['tenant'])) {
                unset($data['tenant']['phone']);
                unset($data['tenant']['email']);
                unset($data['tenant']['settings']);
            }
        }

        return $data;
    }

    /**
     * استعراض طلبات عروض الأسعار المطروحة في السوق الصناعي
     */
    public function listRfqs(array $filters = [], int $perPage = 15, ?string $requestingTenantId = null): LengthAwarePaginator
    {
        $query = Rfq::withoutGlobalScopes()->with(['tenant', 'bids.workshop', 'garmentModel']);

        // إذا كان المستعلم يطلب سجلاته التاريخية الخاصة
        if (!empty($filters['my_history']) || (!empty($filters['tenant_id']) && $requestingTenantId && $filters['tenant_id'] === $requestingTenantId)) {
            $query->where('tenant_id', $requestingTenantId ?? $filters['tenant_id']);
        } else {
            // في سوق العروض العام: تظهر فقط الطلبات المنشورة (المسودات محجوبة تماماً عن مقدمي الخدمة)
            $query->whereIn('status', ['published', 'open']);
        }

        if (!empty($filters['status'])) {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['service_type'])) {
            $query->where('service_type', $filters['service_type']);
        }

        if (!empty($filters['search'])) {
            $s = $filters['search'];
            $query->where(function ($q) use ($s) {
                $q->where('title', 'like', "%{$s}%")
                  ->orWhere('rfq_number', 'like', "%{$s}%")
                  ->orWhere('model_name', 'like', "%{$s}%")
                  ->orWhere('specifications', 'like', "%{$s}%");
            });
        }

        $paginator = $query->latest()->paginate($perPage);

        // تطهير البيانات الخاصة للطلبات التي لا يملكها المتصفح
        $paginator->getCollection()->transform(function (Rfq $rfq) use ($requestingTenantId) {
            return (object) $this->maskPrivateDetails($rfq, $requestingTenantId);
        });

        return $paginator;
    }

    /**
     * تقديم عرض سعر من ورشة لطلب تصنيع (Submit Bid)
     */
    public function submitBid(string $rfqId, string $workshopProfileId, array $data): RfqBid
    {
        return DB::transaction(function () use ($rfqId, $workshopProfileId, $data) {
            $rfq = Rfq::withoutGlobalScopes()->findOrFail($rfqId);

            if (!in_array($rfq->status, ['open', 'published'], true)) {
                throw new InvalidArgumentException('طلب عروض الأسعار غير متاح لاستقبال عروض جديدة (مغلق أو تم ترسيته مسبقاً).');
            }

            $workshop = WorkshopProfile::findOrFail($workshopProfileId);

            // التحقق من عدم وجود تقييد على المصنع بسبب تأخر سداد العمولات أكثر من 14 يوماً
            $this->assertTenantNotRestricted($workshop->tenant_id, 'submit_bid');

            // التحقق الصارم من توثيق ملف الورشة (Stage C.6: Verified Workshop Requirement)
            if (!$workshop->is_verified) {
                throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'ملف ورشة التصنيع قيد المراجعة الإدارية وغير موثق حالياً (WorkshopNotVerified).');
            }

            // التحقق من أن الورشة تتبع نفس المستأجر المصرح له (عند استدعائها عبر سياق مستأجر محدد)
            $callerTenantId = $data['tenant_id'] ?? (auth()->check() ? auth()->user()->tenant_id : null);
            if ($callerTenantId && $workshop->tenant_id !== $callerTenantId) {
                throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'لا يمكنك تقديم عرض سعر نيابة عن ورشة لا تتبع مصنعك.');
            }

            // منع التنافس الذاتي: لا يمكن للورشة المزايدة على طلب لنفس المستأجر (Self-Bidding Prevention)
            if ($workshop->tenant_id === $rfq->tenant_id) {
                throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'لا يمكنك تقديم عرض سعر على طلب القص الخاص بمصنعك (SelfBiddingForbidden).');
            }

            // منع تقديم أكثر من عرض لنفس الورشة على نفس الطلب
            $existing = RfqBid::where('rfq_id', $rfq->id)
                ->where('workshop_profile_id', $workshop->id)
                ->first();

            if ($existing) {
                throw new InvalidArgumentException("قدمت الورشة ({$workshop->workshop_name}) عرضاً سابقاً لهذا الطلب بالفعل.");
            }

            $rate = (float) $data['unit_rate'];
            if ($rate <= 0) {
                throw new InvalidArgumentException('سعر القطعة المعروض يجب أن يكون أكبر من الصفر.');
            }

            return RfqBid::create([
                'rfq_id' => $rfq->id,
                'workshop_profile_id' => $workshop->id,
                'unit_rate' => $rate,
                'promised_lead_days' => (int) ($data['promised_lead_days'] ?? 7),
                'notes' => $data['notes'] ?? null,
                'status' => 'submitted',
            ])->load(['rfq', 'workshop']);
        });
    }

    /**
     * قبول العرض الفائز وترسيته مع تحويله تلقائياً إلى أمر تشغيل JobOrder واحتساب العمولة للطرفين
     */
    public function acceptBid(string $rfqId, string $bidId, string $seekerTenantId, bool $enforceOfferWindow = false): array
    {
        app()->instance('current_tenant_id', $seekerTenantId);

        return DB::transaction(function () use ($rfqId, $bidId, $seekerTenantId, $enforceOfferWindow) {
            $rfq = Rfq::where('tenant_id', $seekerTenantId)->lockForUpdate()->findOrFail($rfqId);

            if (!in_array($rfq->status, ['open', 'published'], true)) {
                throw new InvalidArgumentException('لا يمكن قبول عرض على طلب غير مفتوح.');
            }

            if (!empty($rfq->awarded_bid_id) || $rfq->status === 'offer_selected') {
                throw new InvalidArgumentException('تمت ترسية هذا الطلب بالفعل ولا يمكن إعادة قبوله.');
            }

            // إنفاذ نافذة العروض الإجبارية (60 دقيقة من تاريخ النشر الرسمي حصراً published_at)
            if ($enforceOfferWindow) {
                if (empty($rfq->published_at)) {
                    throw new InvalidArgumentException('لا يمكن قبول العرض على طلب لم يتم نشره رسمياً أو تنقصه بيانات تاريخ النشر.');
                }
                $publishedAt = Carbon::parse($rfq->published_at);
                if (now()->lt($publishedAt->copy()->addMinutes(60))) {
                    $remainingSeconds = now()->diffInSeconds($publishedAt->copy()->addMinutes(60), false);
                    throw new InvalidArgumentException("نافذة استقبال العروض مستمرة لمدة 60 دقيقة من نشر الطلب لضمان تكافؤ الفرص وعدالة المنافسة. يتبقى {$remainingSeconds} ثانية قبل فتح باب الترسية.");
                }
            }

            $bid = RfqBid::where('rfq_id', $rfq->id)->lockForUpdate()->findOrFail($bidId);

            if ($bid->status !== 'submitted') {
                throw new InvalidArgumentException('لا يمكن قبول عرض غير متاح للترسية أو تمت معالجته مسبقاً.');
            }

            $workshop = WorkshopProfile::findOrFail($bid->workshop_profile_id);

            // ترقية العرض الفائز ورفض العروض الأخرى وتعيين حالة اختيار العرض (P3: Offer Selected Lifecycle)
            $bid->status = 'accepted';
            $rfq->awarded_bid_id = $bid->id;
            $rfq->status = 'offer_selected';
            if (\Illuminate\Support\Facades\Schema::hasColumn('rfqs', 'selected_at')) {
                $rfq->selected_at = now();
            }

            RfqBid::where('rfq_id', $rfq->id)
                ->where('id', '!=', $bid->id)
                ->update(['status' => 'rejected']);

            // 1. تحويل العرض إلى أمر تشغيل رسمي JobOrder داخل نظام الـ CMT للشركة الباحثة
            $grossAmount = round((float) $bid->unit_rate * (int) $rfq->target_quantity, 4);

            $jobOrder = JobOrder::create([
                'tenant_id' => $seekerTenantId,
                'order_number' => DocumentNumber::next(null, 'marketplace_job_order', 'JOB-WW'),
                'customer_name' => $workshop->workshop_name,
                'service_type' => $rfq->service_type === 'cutting' ? 'contract_cutting' : 'cmt',
                'total_target_quantity' => $rfq->target_quantity,
                'unit_rate' => $bid->unit_rate,
                'status' => 'pending_receipt',
                'target_delivery_date' => $rfq->expected_delivery_date,
                'notes' => "أمر تشغيل خارجي مرسى عبر منصة وصلة ورش للورشة: {$workshop->workshop_name}. هاتف: {$workshop->phone}. مدة التوريد المتعهد بها: {$bid->promised_lead_days} أيام.",
            ]);

            $bid->converted_job_order_id = $jobOrder->id;
            $bid->save();
            $rfq->save();

            // إذا كانت الورشة تتبع مصنعاً مسجلاً، إنشاء أمر تشغيل وارد له أيضاً في قسم التشغيل للغير CMT
            if (!empty($workshop->tenant_id) && $workshop->tenant_id !== $seekerTenantId) {
                $seekerTenant = Tenant::withoutGlobalScopes()->find($seekerTenantId);
                $seekerName = $seekerTenant ? $seekerTenant->name : 'عميل منصة وصلة ورش';

                $providerCustomer = $this->matchMarketplaceCustomer($workshop->tenant_id, $seekerName, $rfq->phone);

                if (!$providerCustomer) {
                    $providerCustomer = Customer::create([
                        'tenant_id' => $workshop->tenant_id,
                        'code' => 'CUST-WW-' . strtoupper(substr(uniqid(), -5)),
                        'name' => $seekerName,
                        'contact_person' => $rfq->contact_person ?? $seekerName,
                        'phone' => $rfq->phone ?? '01000000000',
                        'address' => ($rfq->governorate ? $rfq->governorate . ' - ' : '') . ($rfq->city ?? 'وصلة ورش B2B'),
                        'payment_terms' => 'cash',
                        'notes' => "عميل وارد عبر منصة وصلة ورش (طلب رقم: {$rfq->rfq_number})",
                        'is_active' => true,
                    ]);
                }

                JobOrder::create([
                    'tenant_id' => $workshop->tenant_id,
                    'customer_id' => $providerCustomer ? $providerCustomer->id : null,
                    'customer_name' => $seekerName,
                    'order_number' => DocumentNumber::next(null, 'marketplace_job_order', 'JOB-WW'),
                    'service_type' => $rfq->service_type === 'cutting' ? 'contract_cutting' : 'cmt',
                    'total_target_quantity' => $rfq->target_quantity,
                    'unit_rate' => $bid->unit_rate,
                    'status' => 'pending_receipt',
                    'target_delivery_date' => $rfq->expected_delivery_date,
                    'notes' => "طلب تشغيل وارد من منصة وصلة ورش (طلب #{$rfq->rfq_number}) - المواصفات: {$rfq->title} - هاتف العميل: " . ($rfq->phone ?? 'غير متوفر'),
                ]);
            }

            // 2. احتساب عمولة المنصة لطالب الخدمة والمنفذ (Two-Sided Commission: 3% + 3%)
            $commissionRate = 3.00;
            $commissionAmount = round(($grossAmount * $commissionRate) / 100, 4);

            // عمولة طالب الخدمة (Requester Commission) - حماية ضد التكرار (Idempotent)
            $commission = MarketplaceCommission::withoutGlobalScopes()
                ->where('rfq_id', $rfq->id)
                ->where('tenant_id', $seekerTenantId)
                ->where('payer_type', 'requester')
                ->first();

            if (!$commission) {
                $commission = MarketplaceCommission::withoutGlobalScopes()->create([
                    'tenant_id' => $seekerTenantId,
                    'rfq_id' => $rfq->id,
                    'rfq_bid_id' => $bid->id,
                    'job_order_id' => $jobOrder->id,
                    'gross_amount' => $grossAmount,
                    'commission_rate' => $commissionRate,
                    'commission_amount' => $commissionAmount,
                    'status' => 'provisional',
                    'due_date' => null,
                    'escalation_level' => 'none',
                    'payer_type' => 'requester',
                ]);
            }

            // عمولة مزود الخدمة (Provider Commission) إذا كانت الورشة تتبع مستأجراً مسجلاً
            $providerCommission = null;
            if (!empty($workshop->tenant_id)) {
                $providerCommission = MarketplaceCommission::withoutGlobalScopes()
                    ->where('rfq_id', $rfq->id)
                    ->where('tenant_id', $workshop->tenant_id)
                    ->where('payer_type', 'provider')
                    ->first();

                if (!$providerCommission) {
                    $providerCommission = MarketplaceCommission::withoutGlobalScopes()->create([
                        'tenant_id' => $workshop->tenant_id,
                        'rfq_id' => $rfq->id,
                        'rfq_bid_id' => $bid->id,
                        'job_order_id' => $jobOrder->id,
                        'gross_amount' => $grossAmount,
                        'commission_rate' => $commissionRate,
                        'commission_amount' => $commissionAmount,
                        'status' => 'provisional',
                        'due_date' => null,
                        'escalation_level' => 'none',
                        'payer_type' => 'provider',
                    ]);
                }
            }

            return [
                'rfq' => $rfq->fresh(['bids.workshop', 'awardedBid']),
                'awarded_bid' => $bid->fresh(),
                'job_order' => $jobOrder,
                'commission' => $commission,
                'provider_commission' => $providerCommission,
            ];
        });
    }

    /**
     * مطابقة عميل منصة وصلة ورش داخل مصنع المنفّذ.
     * الهاتف هو المفتاح الموثوق؛ والاسم لا يكفي وحده إلا إذا كان العميل بلا هاتف،
     * حتى لا تُربط طلبات شخصين مختلفين بنفس الاسم في سجل عميل واحد.
     */
    private function matchMarketplaceCustomer(string $providerTenantId, string $customerName, ?string $phone): ?Customer
    {
        $phone = $phone !== null ? trim($phone) : '';

        if ($phone !== '') {
            $byPhone = Customer::where('tenant_id', $providerTenantId)
                ->where('phone', $phone)
                ->first();
            if ($byPhone) {
                return $byPhone;
            }
        }

        $query = Customer::where('tenant_id', $providerTenantId)->where('name', $customerName);

        if ($phone !== '') {
            $query->where(function ($q) {
                $q->whereNull('phone')->orWhere('phone', '');
            });
        }

        return $query->first();
    }

    /**
     * قبول مباشر للطلب من قبل مصنع Enterprise VIP (Direct Acceptance)
     * يتم إسناد الطلب للمصنع وترسيته فورياً وتحويله لأمر تشغيل رسمي مع إزالته فورياً من الموقع وسوق العروض.
     */
    public function directAcceptRfq(string $rfqId, string $providerTenantId, array $data = []): array
    {
        return DB::transaction(function () use ($rfqId, $providerTenantId, $data) {
            $rfq = Rfq::withoutGlobalScopes()->lockForUpdate()->findOrFail($rfqId);

            if (!in_array($rfq->status, ['open', 'published'], true)) {
                throw new InvalidArgumentException('الطلب غير متاح للقبول (تم قبوله مسبقاً أو غير منشور).');
            }

            // منع قبول طلب المصنع الذاتي
            if ($rfq->tenant_id === $providerTenantId) {
                throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'لا يمكنك قبول طلب مطروح من مصنعك الذاتي.');
            }

            // التحقق من عدم وجود تقييد على المصنع بسبب متأخرات عمولات
            $this->assertTenantNotRestricted($providerTenantId, 'direct_accept');

            // التحقق من أهلية باقة Enterprise
            $entitlement = $this->subscriptionService->hasFeatureEntitlement($providerTenantId, 'waslat_worsh_marketplace');
            if (!$entitlement['allowed']) {
                throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'القبول المباشر للطلبات مقتصر حصرياً على كبرى المصانع المشتركة في باقة Enterprise VIP.');
            }

            // الحصول على ورشة المصنع المعتمدة أو إنشاء ملف ورشة تلقائي موثق لمصنع الـ Enterprise
            $providerTenant = Tenant::withoutGlobalScopes()->find($providerTenantId);
            $workshop = WorkshopProfile::where('tenant_id', $providerTenantId)->first();
            if (!$workshop) {
                $workshop = WorkshopProfile::create([
                    'tenant_id' => $providerTenantId,
                    'workshop_name' => $providerTenant ? ('صالة قص ' . $providerTenant->name) : 'صالة القص المعتمدة',
                    'specialty_type' => $rfq->service_type ?? 'cutting',
                    'active_machines_count' => 10,
                    'daily_capacity_pieces' => 1000,
                    'governorate' => $data['governorate'] ?? 'القاهرة',
                    'city' => $data['city'] ?? null,
                    'phone' => $providerTenant->phone ?? '01000000000',
                    'contact_person' => $providerTenant->name ?? 'مدير العمليات',
                    'is_verified' => true,
                    'is_active' => true,
                ]);
            }

            // إنشاء العرض المقبول مباشرة
            $unitRate = !empty($data['unit_rate']) ? (float) $data['unit_rate'] : ($rfq->max_budget_per_piece ? (float) $rfq->max_budget_per_piece : 15.00);
            $leadDays = !empty($data['promised_lead_days']) ? (int) $data['promised_lead_days'] : 7;

            if ($unitRate <= 0) {
                throw new InvalidArgumentException('سعر القطعة المعروض يجب أن يكون أكبر من الصفر.');
            }

            // سقف ميزانية طالب الخدمة حد صارم: لا يجوز تجاوزه ولو بالقبول المباشر
            $maxBudget = $rfq->max_budget_per_piece !== null ? (float) $rfq->max_budget_per_piece : null;
            if ($maxBudget !== null && $maxBudget > 0 && $unitRate > $maxBudget) {
                throw new InvalidArgumentException(
                    'سعر القطعة المعروض (' . number_format($unitRate, 2) . ') يتجاوز الحد الأقصى الذي حدده طالب الخدمة (' . number_format($maxBudget, 2) . ') ولا يمكن قبول الطلب به.'
                );
            }

            // منع تقديم أكثر من قبول مباشر لنفس الورشة على نفس الطلب
            $existingBid = RfqBid::where('rfq_id', $rfq->id)
                ->where('workshop_profile_id', $workshop->id)
                ->first();
            if ($existingBid) {
                throw new InvalidArgumentException('لديك عرض قائم بالفعل على هذا الطلب، ولا يمكن تقديم قبول مباشر جديد عليه.');
            }

            $bid = RfqBid::create([
                'rfq_id' => $rfq->id,
                'workshop_profile_id' => $workshop->id,
                'unit_rate' => $unitRate,
                'promised_lead_days' => $leadDays,
                'notes' => $data['notes'] ?? 'تم قبول وتثبيت الطلب مباشرة من قبل المصنع المشترك في باقة Enterprise VIP.',
                'status' => 'accepted',
            ]);

            // ترسية الطلب وتغيير حالته فورياً لإخفائه من الويب سايت والسوق العام
            $rfq->awarded_bid_id = $bid->id;
            $rfq->status = 'offer_selected';
            if (\Illuminate\Support\Facades\Schema::hasColumn('rfqs', 'selected_at')) {
                $rfq->selected_at = now();
            }

            RfqBid::where('rfq_id', $rfq->id)
                ->where('id', '!=', $bid->id)
                ->update(['status' => 'rejected']);

            // تحويل العرض إلى أمر تشغيل رسمي JobOrder داخل نظام المصنع المنفّذ القابل للطلب (Enterprise VIP)
            $grossAmount = round((float) $bid->unit_rate * (int) $rfq->target_quantity, 4);

            $seekerTenant = Tenant::withoutGlobalScopes()->find($rfq->tenant_id);
            $customerName = $seekerTenant ? $seekerTenant->name : (!empty($rfq->contact_person) ? $rfq->contact_person : 'عميل منصة وصلة ورش');

            // ربط أو إنشاء العميل في مصنع المنفّذ لإدراجه تلقائياً في سجل عملاء التشغيل للغير
            $customer = $this->matchMarketplaceCustomer($providerTenantId, $customerName, $rfq->phone);

            if (!$customer) {
                $customer = Customer::create([
                    'tenant_id' => $providerTenantId,
                    'code' => 'CUST-WW-' . strtoupper(substr(uniqid(), -5)),
                    'name' => $customerName,
                    'contact_person' => $rfq->contact_person ?? $customerName,
                    'phone' => $rfq->phone ?? '01000000000',
                    'address' => ($rfq->governorate ? $rfq->governorate . ' - ' : '') . ($rfq->city ?? 'وصلة ورش B2B'),
                    'payment_terms' => 'cash',
                    'notes' => "عميل وارد عبر منصة وصلة ورش (طلب رقم: {$rfq->rfq_number})",
                    'is_active' => true,
                ]);
            }

            // إنشاء أمر التشغيل للغير داخل مصنع الـ Enterprise المنفذ
            $jobOrder = JobOrder::create([
                'tenant_id' => $providerTenantId,
                'customer_id' => $customer ? $customer->id : null,
                'customer_name' => $customerName,
                'order_number' => DocumentNumber::next(null, 'marketplace_job_order', 'JOB-WW'),
                'service_type' => $rfq->service_type === 'cutting' ? 'contract_cutting' : 'cmt',
                'total_target_quantity' => $rfq->target_quantity,
                'unit_rate' => $bid->unit_rate,
                'status' => 'pending_receipt',
                'target_delivery_date' => $rfq->expected_delivery_date,
                'notes' => "طلب تشغيل وارد من منصة وصلة ورش (طلب #{$rfq->rfq_number}) - المواصفات: {$rfq->title} - هاتف العميل: " . ($rfq->phone ?? 'غير متوفر') . " - قبول مباشر Enterprise VIP لمصنع: " . ($providerTenant ? $providerTenant->name : $workshop->workshop_name),
            ]);

            $bid->converted_job_order_id = $jobOrder->id;
            $bid->save();
            $rfq->save();

            // إذا كان طالب الخدمة مصنعاً مسجلاً، إنشاء أمر تشغيل خارجي لديه لمتابعة الإنتاج
            $seekerTenantId = $rfq->tenant_id;
            if (!empty($seekerTenantId) && $seekerTenantId !== $providerTenantId) {
                JobOrder::create([
                    'tenant_id' => $seekerTenantId,
                    'order_number' => DocumentNumber::next(null, 'marketplace_job_order', 'JOB-WW'),
                    'customer_name' => $workshop->workshop_name,
                    'service_type' => $rfq->service_type === 'cutting' ? 'contract_cutting' : 'cmt',
                    'total_target_quantity' => $rfq->target_quantity,
                    'unit_rate' => $bid->unit_rate,
                    'status' => 'pending_receipt',
                    'target_delivery_date' => $rfq->expected_delivery_date,
                    'notes' => "أمر تشغيل خارجي مرسى فورياً (VIP) عبر منصة وصلة ورش للمصنع المنفذ: " . ($providerTenant ? $providerTenant->name : $workshop->workshop_name) . " - ورشة: {$workshop->workshop_name}. هاتف: {$workshop->phone}. مدة التوريد المتعهد بها: {$leadDays} أيام.",
                ]);
            }

            // احتساب العمولات - حماية ضد التكرار (Idempotent)
            $commissionRate = 3.00;
            $commissionAmount = round(($grossAmount * $commissionRate) / 100, 4);

            $seekerCommission = MarketplaceCommission::where('rfq_id', $rfq->id)
                ->where('tenant_id', $rfq->tenant_id)
                ->where('payer_type', 'requester')
                ->first();

            if (!$seekerCommission) {
                $seekerCommission = MarketplaceCommission::create([
                    'tenant_id' => $rfq->tenant_id,
                    'rfq_id' => $rfq->id,
                    'rfq_bid_id' => $bid->id,
                    'job_order_id' => $jobOrder->id,
                    'gross_amount' => $grossAmount,
                    'commission_rate' => $commissionRate,
                    'commission_amount' => $commissionAmount,
                    'status' => 'provisional',
                    'due_date' => null,
                    'escalation_level' => 'none',
                    'payer_type' => 'requester',
                ]);
            }

            $providerCommission = MarketplaceCommission::where('rfq_id', $rfq->id)
                ->where('tenant_id', $providerTenantId)
                ->where('payer_type', 'provider')
                ->first();

            if (!$providerCommission) {
                $providerCommission = MarketplaceCommission::create([
                    'tenant_id' => $providerTenantId,
                    'rfq_id' => $rfq->id,
                    'rfq_bid_id' => $bid->id,
                    'job_order_id' => $jobOrder->id,
                    'gross_amount' => $grossAmount,
                    'commission_rate' => $commissionRate,
                    'commission_amount' => $commissionAmount,
                    'status' => 'provisional',
                    'due_date' => null,
                    'escalation_level' => 'none',
                    'payer_type' => 'provider',
                ]);
            }

            return [
                'rfq' => $rfq->fresh(['bids.workshop', 'awardedBid']),
                'bid' => $bid,
                'job_order' => $jobOrder,
            ];
        });
    }

    /**
     * تقييم الورشة بعد إتمام التشغيل
     */
    public function submitReview(array $data): WorkshopReview
    {
        return DB::transaction(function () use ($data) {
            $rfq = Rfq::withoutGlobalScopes()->findOrFail($data['rfq_id']);
            $workshop = WorkshopProfile::findOrFail($data['workshop_profile_id']);

            $review = WorkshopReview::create([
                'rfq_id' => $rfq->id,
                'workshop_profile_id' => $workshop->id,
                'reviewer_tenant_id' => $data['reviewer_tenant_id'],
                'quality_rating' => (int) ($data['quality_rating'] ?? 5),
                'timeliness_rating' => (int) ($data['timeliness_rating'] ?? 5),
                'communication_rating' => (int) ($data['communication_rating'] ?? 5),
                'review_notes' => $data['review_notes'] ?? null,
            ]);

            // إعادة احتساب المتوسط للورشة
            $avg = WorkshopReview::where('workshop_profile_id', $workshop->id)
                ->selectRaw('AVG((quality_rating + timeliness_rating + communication_rating) / 3.0) as overall')
                ->value('overall');

            $workshop->rating_average = round((float) $avg, 2);
            $workshop->completed_jobs_count += 1;
            $workshop->save();

            return $review->load(['workshop', 'reviewerTenant']);
        });
    }

    /**
     * تحديث الحالة التشغيلية لطلب القص بعد اختيار العرض (P3 & P4: Operation Status Tracking)
     * الحالات المسموحة: offer_selected -> in_progress -> delivered -> completed / cancelled
     */
    public function updateOperationStatus(string $rfqId, string $newStatus, string $actorTenantId, ?string $notes = null, bool $isAdmin = false): array
    {
        $validStatuses = ['offer_selected', 'awarded', 'in_progress', 'delivered', 'completed', 'cancelled'];
        if (!in_array($newStatus, $validStatuses, true)) {
            throw new InvalidArgumentException("الحالة التشغيلية المطلوبة ({$newStatus}) غير مدعومة.");
        }

        return DB::transaction(function () use ($rfqId, $newStatus, $actorTenantId, $notes, $isAdmin) {
            $rfq = Rfq::withoutGlobalScopes()->with(['awardedBid.workshop'])->lockForUpdate()->findOrFail($rfqId);

            $isOwner = $rfq->tenant_id === $actorTenantId;
            $isSelectedProvider = $rfq->awardedBid && $rfq->awardedBid->workshop && $rfq->awardedBid->workshop->tenant_id === $actorTenantId;

            if (!$isAdmin && !$isOwner && !$isSelectedProvider) {
                throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'غير مصرح لك بتحديث حالة هذه العملية التشغيلية.');
            }

            // التحقق من قواعد الانتقال بين الحالات حسب هوية الفاعل
            if (!$isAdmin) {
                if ($isSelectedProvider) {
                    // المصنع المنفذ يمكنه فقط: بدء القص in_progress، أو تسجيل التسليم delivered
                    if (!in_array($newStatus, ['in_progress', 'delivered'], true)) {
                        throw new InvalidArgumentException('المصنع المنفذ مصرح له فقط ببدء التشغيل (in_progress) أو إثبات التسليم (delivered).');
                    }
                    if ($newStatus === 'in_progress' && !in_array($rfq->status, ['offer_selected', 'awarded'], true)) {
                        throw new InvalidArgumentException('لا يمكن بدء التشغيل إلا بعد اختيار العرض.');
                    }
                    if ($newStatus === 'delivered' && !in_array($rfq->status, ['in_progress', 'offer_selected', 'awarded'], true)) {
                        throw new InvalidArgumentException('لا يمكن إثبات التسليم للطلب في حالته الحالية.');
                    }
                } elseif ($isOwner) {
                    // طالب الخدمة يمكنه فقط: تأكيد استلام الطلب completed، أو الإلغاء cancelled قبل التسليم
                    if (!in_array($newStatus, ['completed', 'cancelled'], true)) {
                        throw new InvalidArgumentException('صاحب الطلب مصرح له فقط بتأكيد الإتمام (completed) أو الإلغاء (cancelled).');
                    }
                    if ($newStatus === 'completed' && !in_array($rfq->status, ['delivered', 'in_progress'], true)) {
                        throw new InvalidArgumentException('لا يمكن تأكيد إتمام واستلام الطلب قبل تسليمه من قبل الورشة.');
                    }
                    if ($newStatus === 'cancelled' && in_array($rfq->status, ['delivered', 'completed'], true)) {
                        throw new InvalidArgumentException('لا يمكن إلغاء طلب تم تسليمه أو إكماله بالفعل.');
                    }
                }
            }

            $oldStatus = $rfq->status;
            $rfq->status = $newStatus;

            $logistics = is_array($rfq->logistics) ? $rfq->logistics : [];
            $logistics['operation_history'][] = [
                'from_status' => $oldStatus,
                'to_status' => $newStatus,
                'updated_by_tenant' => $actorTenantId,
                'updated_at' => now()->toIso8601String(),
                'notes' => $notes,
            ];
            $rfq->logistics = $logistics;
            $rfq->save();

            // عند اكتمال واستلام الطلب: تنشيط عمولات المنصة وتحويلها لمستحقة السداد (Pending) مع تحديد موعد الاستحقاق
            if ($newStatus === 'completed') {
                $this->activateCommissionsForCompletedRfq($rfq);
            } elseif ($newStatus === 'cancelled') {
                $this->cancelCommissionsForCancelledRfq($rfq, $notes);
            }

            return [
                'rfq_id' => $rfq->id,
                'previous_status' => $oldStatus,
                'current_status' => $rfq->status,
                'notes' => $notes,
                'updated_at' => now()->toIso8601String(),
            ];
        });
    }

    /**
     * استعراض العروض المقدمة من مصنع/ورش المستأجر الحالي (P4: My Submitted Offers)
     */
    public function listMyBids(string $tenantId): array
    {
        $workshopIds = WorkshopProfile::where('tenant_id', $tenantId)->pluck('id');

        $bids = RfqBid::withoutGlobalScopes()
            ->whereIn('workshop_profile_id', $workshopIds)
            ->with(['rfq.garmentModel', 'workshop'])
            ->latest()
            ->get();

        return $bids->map(function (RfqBid $bid) use ($tenantId) {
            $rfq = $bid->rfq;
            $isWinning = $bid->status === 'accepted' || ($rfq && $rfq->awarded_bid_id === $bid->id);
            $hasLost = $rfq && in_array($rfq->status, ['offer_selected', 'awarded', 'in_progress', 'delivered', 'completed'], true) && !$isWinning;
            $canWithdraw = $bid->status === 'submitted' && $rfq && in_array($rfq->status, ['open', 'published'], true);

            return [
                'id' => $bid->id,
                'rfq_id' => $bid->rfq_id,
                'rfq_title' => $rfq?->title ?? 'طلب قص',
                'rfq_number' => $rfq?->rfq_number ?? '',
                'rfq_status' => $rfq?->status ?? 'open',
                'target_quantity' => $rfq?->target_quantity ?? 0,
                'expected_delivery_date' => $rfq?->expected_delivery_date?->toDateString(),
                'workshop_name' => $bid->workshop?->workshop_name ?? '',
                'unit_rate' => (float) $bid->unit_rate,
                'total_amount' => round((float) $bid->unit_rate * (int) ($rfq?->target_quantity ?? 1), 2),
                'promised_lead_days' => (int) $bid->promised_lead_days,
                'notes' => $bid->notes,
                'status' => $bid->status,
                'is_winner' => $isWinning,
                'lost_to_another' => $hasLost,
                'can_withdraw' => $canWithdraw,
                'created_at' => $bid->created_at?->toIso8601String(),
            ];
        })->toArray();
    }

    /**
     * سحب عرض سعر مقدم من قبل المصنع قبل اختياره (P4: Withdraw Bid)
     */
    public function withdrawBid(string $bidId, string $tenantId): bool
    {
        $bid = RfqBid::withoutGlobalScopes()->with(['workshop', 'rfq'])->findOrFail($bidId);

        if (!$bid->workshop || $bid->workshop->tenant_id !== $tenantId) {
            throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'غير مصرح لك بسحب هذا العرض.');
        }

        if ($bid->status !== 'submitted') {
            throw new InvalidArgumentException('لا يمكن سحب عرض تمت معالجته أو سحبه مسبقاً.');
        }

        if (!$bid->rfq || !in_array($bid->rfq->status, ['open', 'published'], true)) {
            throw new InvalidArgumentException('لا يمكن سحب العرض بعد إغلاق الطلب أو ترسيته.');
        }

        $bid->status = 'withdrawn';
        $bid->save();

        return true;
    }

    /**
     * استعراض العمليات الجارية المسندة للورشة بعد الفوز بالعرض (P4: My Selected Operations)
     */
    public function listMyOperations(string $tenantId): array
    {
        $workshopIds = WorkshopProfile::where('tenant_id', $tenantId)->pluck('id');

        $rfqs = Rfq::withoutGlobalScopes()
            ->whereHas('awardedBid', fn ($q) => $q->whereIn('workshop_profile_id', $workshopIds))
            ->with(['awardedBid.workshop', 'garmentModel'])
            ->latest('updated_at')
            ->get();

        return $rfqs->map(function (Rfq $rfq) {
            $bid = $rfq->awardedBid;
            $unitRate = $bid ? (float) $bid->unit_rate : 0.0;
            $totalPrice = round($unitRate * (int) $rfq->target_quantity, 2);

            return [
                'id' => $rfq->id,
                'rfq_number' => $rfq->rfq_number,
                'title' => $rfq->title,
                'service_type' => $rfq->service_type,
                'target_quantity' => (int) $rfq->target_quantity,
                'status' => $rfq->status,
                'operation_status' => $rfq->status,
                'expected_delivery_date' => $rfq->expected_delivery_date?->toDateString(),
                'fabric_details' => $rfq->fabric_details,
                'production_details' => $rfq->production_details,
                'specifications' => $rfq->specifications,
                'workshop_name' => $bid?->workshop?->workshop_name ?? '',
                'unit_rate' => $unitRate,
                'agreed_total_price' => $totalPrice,
                'selected_at' => $rfq->selected_at?->toIso8601String() ?? $rfq->updated_at?->toIso8601String(),
                'notes' => $rfq->notes,
                'logistics_summary' => [
                    'pickup_governorate' => $rfq->logistics['pickup_governorate'] ?? null,
                    'delivery_governorate' => $rfq->logistics['delivery_governorate'] ?? null,
                ],
            ];
        })->toArray();
    }

    /**
     * عرض قائمة عمولات المصنع أو الورشة الحالية مع إمكانية التصفية (Tenant Commission Obligations)
     */
    public function getMyCommissions(string $tenantId, array $filters = []): \Illuminate\Pagination\LengthAwarePaginator
    {
        $query = MarketplaceCommission::where('tenant_id', $tenantId)
            ->with([
                'rfq:id,rfq_number,title,target_quantity,expected_delivery_date',
                'bid:id,unit_rate,promised_lead_days',
                'jobOrder:id,order_number,status',
                'latestSubmission',
            ]);

        if (!empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['payer_type']) && $filters['payer_type'] !== 'all') {
            $query->where('payer_type', $filters['payer_type']);
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 5), 50);
        $paginator = $query->latest()->paginate($perPage);
        $paginator->getCollection()->transform(function (MarketplaceCommission $comm) {
            $comm->is_overdue = $comm->isOverdue();
            $comm->days_overdue = $comm->daysOverdue();
            return $comm;
        });
        return $paginator;
    }

    /**
     * تفاصيل عمولة معينة مع التحقق الصارم من العزل
     */
    public function getCommission(string $id, string $tenantId, bool $isPlatformAdmin = false): MarketplaceCommission
    {
        $query = $isPlatformAdmin 
            ? MarketplaceCommission::withoutGlobalScopes() 
            : MarketplaceCommission::where('tenant_id', $tenantId);

        $commission = $query->with([
            'tenant:id,name,subdomain',
            'rfq',
            'bid.workshop',
            'jobOrder',
            'submissions.submitter:id,name,email',
            'submissions.reviewer:id,name,email',
            'reviewer:id,name,email',
        ])->findOrFail($id);

        if (!$isPlatformAdmin && $commission->tenant_id !== $tenantId) {
            throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'غير مصرح بالوصول إلى سجل عمولة تابع لمستأجر آخر.');
        }

        return $commission;
    }

    /**
     * تقديم إثبات سداد العمولة عبر إنستاباي من قبل صاحب الالتزام (Payer Payment Submission)
     */
    public function submitCommissionPayment(string $commissionId, string $tenantId, array $data, $uploadedFile, ?int $userId = null): MarketplaceCommission
    {
        return DB::transaction(function () use ($commissionId, $tenantId, $data, $uploadedFile, $userId) {
            $commission = MarketplaceCommission::withoutGlobalScopes()
                ->where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($commissionId);

            if ($commission->status === 'paid') {
                throw new InvalidArgumentException('تم سداد واعتماد هذه العمولة مسبقاً بنجاح.');
            }

            if ($commission->status === 'waived') {
                throw new InvalidArgumentException('تم إعفاء هذه العمولة بقرار إداري ولا تتطلب سداداً.');
            }

            if ($commission->status === 'provisional') {
                throw new InvalidArgumentException('العمولة ما زالت مشروطة بإتمام واستلام عملية التشغيل (Provisional) ولا تستحق السداد إلا بعد إنجاز الطلب.');
            }

            if ($commission->status === 'cancelled') {
                throw new InvalidArgumentException('هذه العمولة ملغاة لإلغاء أمر التشغيل ولا تتطلب سداداً.');
            }

            // التحقق من صحة المبلغ المسدد ومطابقته لقيمة العمولة (هامش تقريب 0.05 ج.م)
            $submittedAmount = round((float) $data['transfer_amount'], 4);
            $requiredAmount = (float) $commission->commission_amount;
            if (abs($submittedAmount - $requiredAmount) > 0.05) {
                throw new InvalidArgumentException("المبلغ المحول ({$submittedAmount} ج.م) يجب أن يطابق تماماً قيمة العمولة المستحقة ({$requiredAmount} ج.م).");
            }

            // حفظ ملف إثبات السداد بشكل خاص ومحمي (Private Storage)
            $extension = strtolower($uploadedFile->getClientOriginalExtension());
            $randomToken = strtoupper(substr(bin2hex(random_bytes(6)), 0, 10));
            $safeFileName = "comm_receipt_{$commission->id}_{$randomToken}.{$extension}";
            $storageDir = "marketplace_receipts/{$tenantId}";
            $filePath = $uploadedFile->storeAs($storageDir, $safeFileName, 'local');

            if (!$filePath) {
                throw new \RuntimeException('تعذر حفظ ملف الإيصال على السيرفر.');
            }

            // إنشاء سجل تقديم الإثبات في سجل التقديمات غير القابل للحذف
            $submission = MarketplaceCommissionSubmission::create([
                'commission_id' => $commission->id,
                'tenant_id' => $tenantId,
                'submitted_by' => $userId,
                'transfer_reference' => trim((string) $data['transfer_reference']),
                'transfer_date' => $data['transfer_date'],
                'transfer_amount' => $submittedAmount,
                'receipt_file_path' => $filePath,
                'receipt_original_name' => $uploadedFile->getClientOriginalName(),
                'receipt_mime_type' => $uploadedFile->getClientMimeType() ?: 'application/octet-stream',
                'receipt_file_size' => $uploadedFile->getSize(),
                'notes' => $data['notes'] ?? null,
                'status' => 'pending_review',
            ]);

            // تحديث حالة العمولة إلى قيد المراجعة وتعيين تاريخ التقديم
            $commission->status = 'payment_submitted';
            $commission->payment_submitted_at = now();
            $commission->payment_notes = $data['notes'] ?? null;
            $commission->rejection_reason = null; // تصفير سبب الرفض القديم إن وجد
            $commission->save();

            \App\Models\AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $tenantId,
                'user_id' => $userId,
                'action' => 'marketplace_commission_payment_submitted',
                'auditable_type' => MarketplaceCommission::class,
                'auditable_id' => $commission->id,
                'new_values' => [
                    'submission_id' => $submission->id,
                    'transfer_reference' => $data['transfer_reference'],
                    'transfer_amount' => $submittedAmount,
                ],
                'ip_address' => request()->ip(),
            ]);

            return $commission->fresh(['submissions', 'latestSubmission']);
        });
    }

    /**
     * تنزيل أو معاينة إيصال سداد العمولة مع التحقق الصارم من الأذونات
     */
    public function getCommissionReceiptForDownload(string $commissionId, string $tenantId, bool $isPlatformAdmin = false): array
    {
        $query = $isPlatformAdmin
            ? MarketplaceCommission::withoutGlobalScopes()
            : MarketplaceCommission::withoutGlobalScopes()->where('tenant_id', $tenantId);

        $commission = $query->with('latestSubmission')->findOrFail($commissionId);

        if (!$isPlatformAdmin && $commission->tenant_id !== $tenantId) {
            throw new \Symfony\Component\HttpKernel\Exception\HttpException(403, 'غير مصرح بتنزيل إيصال عمولة تابع لمستأجر آخر.');
        }

        $submission = $commission->latestSubmission;
        if (!$submission || !Storage::disk('local')->exists($submission->receipt_file_path)) {
            throw new \Symfony\Component\HttpKernel\Exception\HttpException(404, 'ملف إيصال السداد غير موجود على السيرفر.');
        }

        return [
            'storage_path' => $submission->receipt_file_path,
            'filename' => $submission->receipt_original_name,
            'mime_type' => $submission->receipt_mime_type,
        ];
    }

    /**
     * لوحة المشرف العام: استعراض جميع عمولات السوق مع التصفية والبحث
     */
    public function adminListCommissions(array $filters = []): \Illuminate\Pagination\LengthAwarePaginator
    {
        $query = MarketplaceCommission::withoutGlobalScopes()
            ->with([
                'tenant:id,name,subdomain',
                'rfq:id,rfq_number,title,target_quantity',
                'jobOrder:id,order_number,status',
                'latestSubmission.submitter:id,name,email',
                'reviewer:id,name,email',
            ]);

        if (!empty($filters['status']) && $filters['status'] !== 'all') {
            $query->where('status', $filters['status']);
        }

        if (!empty($filters['payer_type']) && $filters['payer_type'] !== 'all') {
            $query->where('payer_type', $filters['payer_type']);
        }

        if (!empty($filters['search'])) {
            $term = trim($filters['search']);
            $query->where(function ($q) use ($term) {
                $q->whereHas('rfq', fn ($sub) => $sub->where('rfq_number', 'like', "%{$term}%")->orWhere('title', 'like', "%{$term}%"))
                  ->orWhereHas('tenant', fn ($sub) => $sub->where('name', 'like', "%{$term}%"))
                  ->orWhereHas('latestSubmission', fn ($sub) => $sub->where('transfer_reference', 'like', "%{$term}%"));
            });
        }

        $perPage = min(max((int) ($filters['per_page'] ?? 15), 5), 50);
        return $query->latest('created_at')->paginate($perPage);
    }

    /**
     * لوحة المشرف العام: اعتماد وتأكيد استلام تحويل إنستاباي يدوياً وإثبات القيد المالي
     */
    public function adminApproveCommission(string $commissionId, int $adminId, ?string $notes = null): MarketplaceCommission
    {
        return DB::transaction(function () use ($commissionId, $adminId, $notes) {
            $commission = MarketplaceCommission::withoutGlobalScopes()
                ->lockForUpdate()
                ->findOrFail($commissionId);

            if ($commission->status === 'paid') {
                return $commission; // الحماية ضد التكرار
            }

            if (!in_array($commission->status, ['payment_submitted', 'pending', 'under_review', 'rejected'], true)) {
                throw new InvalidArgumentException("لا يمكن اعتماد عمولة بحالتها الحالية [{$commission->status}].");
            }

            $commission->status = 'paid';
            $commission->paid_at = now();
            $commission->paid_amount = $commission->commission_amount;
            $commission->reviewed_by = $adminId;
            $commission->reviewed_at = now();
            $commission->admin_notes = $notes;
            $commission->save();

            // تحديث حالة آخر تقديم إثبات إلى approved
            $latestSubmission = $commission->submissions()->withoutGlobalScopes()->latest('created_at')->first();
            if ($latestSubmission) {
                $latestSubmission->status = 'approved';
                $latestSubmission->reviewed_by = $adminId;
                $latestSubmission->reviewed_at = now();
                $latestSubmission->admin_notes = $notes;
                $latestSubmission->save();
            }

            // إثبات القيد المحاسبي في دفتر اليومية للمستأجر (Double-entry accounting integration)
            try {
                if (app()->bound(\App\Services\AccountingService::class)) {
                    $accService = app(\App\Services\AccountingService::class);
                    $existingEntry = \App\Models\JournalEntry::where('tenant_id', $commission->tenant_id)
                        ->where('reference_type', 'MarketplaceCommission')
                        ->where('reference_id', $commission->id)
                        ->first();

                    if (!$existingEntry) {
                        $accService->initializeDefaultChartOfAccounts($commission->tenant_id);

                        // 1. حساب النقدية والبنك المستلم (Cash/Bank Asset - Debit increases)
                        $accCashBank = \App\Models\ChartOfAccount::where('tenant_id', $commission->tenant_id)
                            ->whereIn('code', ['1021', '1022', '1011'])
                            ->where('is_postable', true)
                            ->first();

                        if (!$accCashBank) {
                            $accCashBank = \App\Models\ChartOfAccount::where('tenant_id', $commission->tenant_id)
                                ->where('is_cash_bank', true)
                                ->where('is_postable', true)
                                ->first() ?? \App\Models\ChartOfAccount::where('tenant_id', $commission->tenant_id)->where('code', '1010')->first();
                        }

                        // 2. The tenant PAYS this commission to the platform: it is an expense
                        //    (Debit) and a cash/bank outflow (Credit), not revenue.
                        $accExpense = \App\Models\ChartOfAccount::where('tenant_id', $commission->tenant_id)
                            ->where('type', 'expense')
                            ->where('is_postable', true)
                            ->where(function ($q) {
                                $q->where('name', 'like', '%عمول%')->orWhere('name', 'like', '%ommission%');
                            })
                            ->first()
                            ?? \App\Models\ChartOfAccount::where('tenant_id', $commission->tenant_id)
                                ->where('type', 'expense')
                                ->where('is_postable', true)
                                ->orderBy('code')
                                ->first();

                        if (!$accCashBank || !$accExpense) {
                            // Do not mark the commission paid without a ledger entry.
                            throw new InvalidArgumentException('تعذر ترحيل قيد العمولة: حساب النقدية أو حساب مصروف العمولة غير موجود في دليل الحسابات.');
                        }

                        $accService->createJournalEntry([
                            'tenant_id' => $commission->tenant_id,
                            'reference_type' => 'MarketplaceCommission',
                            'reference_id' => $commission->id,
                            'entry_number' => DocumentNumber::next(null, 'marketplace_commission_journal', 'JV-COMM'),
                            'entry_date' => now()->toDateString(),
                            'description' => "سداد عمولة منصة وصلة ورش (3%) عبر إنستاباي - طلب #{$commission->rfq?->rfq_number}",
                            'lines' => [
                                [
                                    'account_id' => $accExpense->id,
                                    'debit' => (float) $commission->commission_amount,
                                    'credit' => 0.00,
                                    'description' => 'مصروف عمولة منصة وصلة ورش 3%',
                                ],
                                [
                                    'account_id' => $accCashBank->id,
                                    'debit' => 0.00,
                                    'credit' => (float) $commission->commission_amount,
                                    'description' => 'سداد عمولة عبر إنستاباي (نقص النقدية)',
                                ],
                            ],
                        ]);
                    }
                }
            } catch (InvalidArgumentException $e) {
                throw $e;
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::error("Commission journal failed for {$commission->id}: " . $e->getMessage());
                throw new InvalidArgumentException('تعذر ترحيل قيد العمولة محاسبياً؛ لم يتم اعتماد السداد.');
            }

            \App\Models\AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $commission->tenant_id,
                'user_id' => $adminId,
                'action' => 'marketplace_commission_approved',
                'auditable_type' => MarketplaceCommission::class,
                'auditable_id' => $commission->id,
                'new_values' => [
                    'status' => 'paid',
                    'paid_amount' => $commission->commission_amount,
                    'admin_notes' => $notes,
                ],
                'ip_address' => request()->ip(),
            ]);

            return $commission->fresh(['submissions', 'latestSubmission']);
        });
    }

    /**
     * لوحة المشرف العام: رفض إثبات سداد مع إلزامية توضيح السبب
     */
    public function adminRejectCommission(string $commissionId, int $adminId, string $rejectionReason, ?string $notes = null): MarketplaceCommission
    {
        return DB::transaction(function () use ($commissionId, $adminId, $rejectionReason, $notes) {
            $commission = MarketplaceCommission::withoutGlobalScopes()
                ->lockForUpdate()
                ->findOrFail($commissionId);

            if ($commission->status === 'paid') {
                throw new InvalidArgumentException('لا يمكن رفض عمولة تم اعتماد سدادها مسبقاً.');
            }

            $commission->status = 'rejected';
            $commission->reviewed_by = $adminId;
            $commission->reviewed_at = now();
            $commission->rejection_reason = $rejectionReason;
            $commission->admin_notes = $notes;
            $commission->save();

            // تحديث سجل التقديم الأخير
            $latestSubmission = $commission->submissions()->withoutGlobalScopes()->latest('created_at')->first();
            if ($latestSubmission) {
                $latestSubmission->status = 'rejected';
                $latestSubmission->reviewed_by = $adminId;
                $latestSubmission->reviewed_at = now();
                $latestSubmission->rejection_reason = $rejectionReason;
                $latestSubmission->admin_notes = $notes;
                $latestSubmission->save();
            }

            \App\Models\AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $commission->tenant_id,
                'user_id' => $adminId,
                'action' => 'marketplace_commission_rejected',
                'auditable_type' => MarketplaceCommission::class,
                'auditable_id' => $commission->id,
                'new_values' => [
                    'status' => 'rejected',
                    'rejection_reason' => $rejectionReason,
                ],
                'ip_address' => request()->ip(),
            ]);

            return $commission->fresh(['submissions', 'latestSubmission']);
        });
    }

    /**
     * لوحة المشرف العام: إعفاء العمولة بقرار إداري
     */
    public function adminWaiveCommission(string $commissionId, int $adminId, string $waiveReason): MarketplaceCommission
    {
        return DB::transaction(function () use ($commissionId, $adminId, $waiveReason) {
            $commission = MarketplaceCommission::withoutGlobalScopes()
                ->lockForUpdate()
                ->findOrFail($commissionId);

            if ($commission->status === 'paid') {
                throw new InvalidArgumentException('لا يمكن إعفاء عمولة تم سدادها بالفعل.');
            }

            $commission->status = 'waived';
            $commission->reviewed_by = $adminId;
            $commission->reviewed_at = now();
            $commission->admin_notes = "تم الإعفاء الإداري: {$waiveReason}";
            $commission->save();

            \App\Models\AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $commission->tenant_id,
                'user_id' => $adminId,
                'action' => 'marketplace_commission_waived',
                'auditable_type' => MarketplaceCommission::class,
                'auditable_id' => $commission->id,
                'new_values' => [
                    'status' => 'waived',
                    'waive_reason' => $waiveReason,
                ],
                'ip_address' => request()->ip(),
            ]);

            return $commission->fresh();
        });
    }

    /**
     * تنشيط العمولات المشروطة بعد اكتمال واستلام أمر التشغيل رسمياً
     */
    public function activateCommissionsForCompletedRfq(Rfq $rfq, int $dueDays = 7): array
    {
        $commissions = MarketplaceCommission::withoutGlobalScopes()
            ->where('rfq_id', $rfq->id)
            ->whereIn('status', ['provisional', 'pending'])
            ->get();

        $activated = [];
        foreach ($commissions as $comm) {
            if ($comm->status === 'provisional' || empty($comm->due_date)) {
                $comm->status = 'pending';
                $comm->activated_at = now();
                $comm->due_date = now()->addDays($dueDays);
                $comm->escalation_level = 'none';
                $comm->save();

                \App\Models\AuditLog::withoutGlobalScopes()->create([
                    'tenant_id' => $comm->tenant_id,
                    'action' => 'marketplace_commission_activated',
                    'auditable_type' => MarketplaceCommission::class,
                    'auditable_id' => $comm->id,
                    'new_values' => [
                        'status' => 'pending',
                        'due_date' => $comm->due_date?->toIso8601String(),
                        'activated_at' => $comm->activated_at?->toIso8601String(),
                    ],
                    'ip_address' => request()->ip() ?? '127.0.0.1',
                ]);

                $activated[] = $comm;
            }
        }

        return $activated;
    }

    /**
     * إلغاء العمولات المشروطة عند إلغاء طلب القص قبل الاستلام والتسليم
     */
    public function cancelCommissionsForCancelledRfq(Rfq $rfq, ?string $reason = null): void
    {
        $provisionalCommissions = MarketplaceCommission::withoutGlobalScopes()
            ->where('rfq_id', $rfq->id)
            ->where('status', 'provisional')
            ->get();

        foreach ($provisionalCommissions as $comm) {
            $comm->status = 'cancelled';
            $comm->admin_notes = "ألغيت العمولة المشروطة لإلغاء طلب التشغيل قبل الاستلام. " . ($reason ?? '');
            $comm->save();

            \App\Models\AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $comm->tenant_id,
                'action' => 'marketplace_commission_cancelled',
                'auditable_type' => MarketplaceCommission::class,
                'auditable_id' => $comm->id,
                'new_values' => ['status' => 'cancelled'],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);
        }
    }

    /**
     * فحص ما إذا كان المستأجر مقيداً عن تقديم عروض أو طلبات جديدة لتجاوزه مهلة الـ 14 يوماً
     */
    public function isTenantBiddingRestricted(?string $tenantId): bool
    {
        if (!$tenantId) {
            return false;
        }

        return MarketplaceCommission::withoutGlobalScopes()
            ->where('tenant_id', $tenantId)
            ->whereIn('status', ['pending', 'rejected'])
            ->whereNotNull('due_date')
            ->where(function ($q) {
                $q->whereIn('escalation_level', ['restricted', 'admin_review'])
                  ->orWhere('due_date', '<', now()->subDays(14));
            })
            ->exists();
    }

    /**
     * التحقق الصارم من عدم وجود تقييد على المستأجر قبل بدء أي عملية تنافسية جديدة
     * (ملاحظة معمارية: أوامر التشغيل القائمة تظل تعمل بشكل طبيعي وتام دون أي تعطيل للإنتاج)
     */
    public function assertTenantNotRestricted(?string $tenantId, string $actionType = 'bid'): void
    {
        if ($this->isTenantBiddingRestricted($tenantId)) {
            $actionDesc = match ($actionType) {
                'create_rfq' => 'إنشاء طلبات تصنيع جديدة',
                'direct_accept' => 'قبول طلبات تشغيل جديدة',
                default => 'تقديم عروض أسعار جديدة',
            };
            throw new \Symfony\Component\HttpKernel\Exception\HttpException(
                403,
                "تم تقييد {$actionDesc} لتجاوز مهلة سداد عمولة المنصة المستحقة 14 يوماً. تبقى أوامر التشغيل الجارية قيد التنفيذ كالمعتاد لحين تسوية الالتزام."
            );
        }
    }

    /**
     * دورة الفحص وتصعيد الإنذارات المتدرجة للمتأخرات المالية للعمولات:
     * - استحقاق السداد: ظهور الالتزام وإرشادات السداد
     * - تأخر 3 أيام: إرسال تذكير بالسداد (Reminder)
     * - تأخر 7 أيام: إرسال إنذار رسمي (Warning)
     * - تأخر 14 يوماً: تقييد المزايدة وقبول العمل الجديد (مع بقاء أوامر التشغيل القائمة نشطة)
     * - تأخر 30 يوماً: إحالة للمراجعة الإدارية للمشرف العام بدون إيقاف تلقائي (Super Admin Review)
     */
    public function checkAndEnforceOverdueCommissions(): array
    {
        $overdueCommissions = MarketplaceCommission::withoutGlobalScopes()
            ->whereIn('status', ['pending', 'rejected', 'payment_submitted', 'under_review'])
            ->whereNotNull('due_date')
            ->where('due_date', '<', now())
            ->get();

        $summary = [
            'total_overdue' => $overdueCommissions->count(),
            'reminders' => 0,
            'warnings' => 0,
            'restricted' => 0,
            'admin_review' => 0,
            'paused_under_review' => 0,
        ];

        foreach ($overdueCommissions as $comm) {
            // تعليق التصعيد في حالة تقديم إثبات سداد قيد المراجعة
            if (in_array($comm->status, ['payment_submitted', 'under_review'], true)) {
                $summary['paused_under_review']++;
                continue;
            }

            $effectiveDueDate = $comm->extended_due_date ?? $comm->due_date;
            if (now()->lte($effectiveDueDate)) {
                continue;
            }

            $daysOverdue = (int) $effectiveDueDate->diffInDays(now());
            $previousLevel = $comm->escalation_level ?? 'none';
            $newLevel = 'none';

            if ($daysOverdue >= 30) {
                $newLevel = 'admin_review';
                $summary['admin_review']++;
            } elseif ($daysOverdue >= 14) {
                $newLevel = 'restricted';
                $summary['restricted']++;
            } elseif ($daysOverdue >= 7) {
                $newLevel = 'warning';
                $summary['warnings']++;
            } elseif ($daysOverdue >= 3) {
                $newLevel = 'reminder';
                $summary['reminders']++;
            }

            if ($newLevel !== $previousLevel) {
                $comm->escalation_level = $newLevel;
                $comm->last_escalated_at = now();
                $comm->save();

                \App\Models\AuditLog::withoutGlobalScopes()->create([
                    'tenant_id' => $comm->tenant_id,
                    'action' => 'marketplace_commission_escalated',
                    'auditable_type' => MarketplaceCommission::class,
                    'auditable_id' => $comm->id,
                    'new_values' => [
                        'previous_level' => $previousLevel,
                        'new_level' => $newLevel,
                        'days_overdue' => $daysOverdue,
                    ],
                    'ip_address' => request()->ip() ?? '127.0.0.1',
                ]);
            }
        }

        return $summary;
    }

    /**
     * منح تمديد استثنائي لمهلة سداد العمولة من قبل المشرف العام مع تسجيل السبب في سجل التدقيق
     */
    public function adminGrantExtension(string $commissionId, int $adminId, string $newDueDate, string $reason): MarketplaceCommission
    {
        return DB::transaction(function () use ($commissionId, $adminId, $newDueDate, $reason) {
            $commission = MarketplaceCommission::withoutGlobalScopes()
                ->lockForUpdate()
                ->findOrFail($commissionId);

            $parsedDate = Carbon::parse($newDueDate);
            if ($parsedDate->isPast()) {
                throw new InvalidArgumentException('تاريخ التمديد يجب أن يكون في المستقبل.');
            }

            $oldDueDate = $commission->due_date;
            $commission->due_date = $parsedDate;
            $commission->extended_due_date = $parsedDate;
            $commission->extension_reason = $reason;
            $commission->extended_by = $adminId;
            $commission->escalation_level = 'none';
            $commission->save();

            \App\Models\AuditLog::withoutGlobalScopes()->create([
                'tenant_id' => $commission->tenant_id,
                'user_id' => $adminId,
                'action' => 'marketplace_commission_extension_granted',
                'auditable_type' => MarketplaceCommission::class,
                'auditable_id' => $commission->id,
                'new_values' => [
                    'previous_due_date' => $oldDueDate?->toIso8601String(),
                    'new_due_date' => $parsedDate->toIso8601String(),
                    'reason' => $reason,
                ],
                'ip_address' => request()->ip() ?? '127.0.0.1',
            ]);

            return $commission->fresh();
        });
    }

    /**
     * إرشادات وبيانات حساب إنستاباي الرسمي للمنصة لتحصيل العمولات
     */
    public function getPublicInstaPayInstructions(): array
    {
        $settings = \App\Http\Controllers\Api\SubscriptionPaymentRequestController::getPlatformPaymentSettings();

        return [
            'instapay_identifier' => $settings['instapay_ipa_enabled'] ? $settings['instapay_ipa_address'] : ($settings['instapay_phone_number'] ?? 'waslatworsh@instapay'),
            'instapay_account_name' => $settings['bank_account_name'] ?? 'منصة وصلة ورش الصناعية - GarmentOS',
            'support_phone' => $settings['support_phone_number'] ?? '01220821706',
            'instructions_ar' => 'يرجى فتح تطبيق إنستاباي وتحويل قيمة عمولة المنصة (3%) إلى المعرّف الموضح أعلاه، مع كتابة كود الطلب في خانة الملاحظات، ثم إرفاق صورة إيصال التحويل للاعتماد فوراً.',
            'instructions_en' => 'Please open the InstaPay app and transfer the 3% platform commission to the identifier above, specifying the RFQ reference in the notes, then upload the receipt screenshot for verification.',
            'commission_rate_percentage' => 3.00,
            'currency' => 'EGP',
        ];
    }
}
