<?php

namespace App\Services;

use App\Exceptions\IdempotencyCollisionException;
use App\Models\BillOfMaterial;
use App\Models\BomItem;
use App\Models\Branch;
use App\Models\BundleStageLog;
use App\Models\CuttingBundle;
use App\Models\CuttingOrder;
use App\Models\CustomerMaterial;
use App\Models\GarmentModel;
use App\Models\InventoryItem;
use App\Models\InventoryTransaction;
use App\Models\JournalEntry;
use App\Models\Pattern;
use App\Models\ProductionOrder;
use App\Models\ProductionCostSheet;
use App\Models\ProductionOrderItem;
use App\Models\ProductionStage;
use App\Models\ProductVariant;
use App\Models\QualityDefect;
use App\Models\QualityInspection;
use App\Models\Warehouse;
use Exception;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class ProductionService
{
    public function __construct(
        protected InventoryService $inventoryService
    ) {}

    /**
     * حساب بصمة معيارية موحدة لطلب أمر الإنتاج للتحقق الدقيق من الـ Idempotency
     */
    public function calculateProductionOrderFingerprint(array $data, array $items): string
    {
        $normalizedItems = [];
        foreach ($items as $item) {
            $normalizedItems[] = [
                'color_id' => (string) ($item['color_id'] ?? ''),
                'size_id' => (string) ($item['size_id'] ?? ''),
                'product_variant_id' => (string) ($item['product_variant_id'] ?? ''),
                'planned_quantity' => (int) ($item['planned_quantity'] ?? 0),
            ];
        }

        // ترتيب البنود ترتيباً ثابتاً لضمان عدم تأثر البصمة بترتيب المصفوفة
        usort($normalizedItems, function ($a, $b) {
            return strcmp(
                $a['color_id'] . '|' . $a['size_id'] . '|' . $a['product_variant_id'],
                $b['color_id'] . '|' . $b['size_id'] . '|' . $b['product_variant_id']
            );
        });

        $canonical = [
            'garment_model_id' => (string) ($data['garment_model_id'] ?? ''),
            'bill_of_material_id' => !empty($data['bill_of_material_id']) ? (string) $data['bill_of_material_id'] : null,
            'branch_id' => !empty($data['branch_id']) ? (string) $data['branch_id'] : null,
            'planned_start_date' => isset($data['planned_start_date']) ? substr((string)$data['planned_start_date'], 0, 10) : null,
            'target_delivery_date' => isset($data['target_delivery_date']) ? substr((string)$data['target_delivery_date'], 0, 10) : null,
            'priority' => (string) ($data['priority'] ?? 'normal'),
            'items' => $normalizedItems,
        ];

        return hash('sha256', json_encode($canonical, JSON_UNESCAPED_UNICODE));
    }

    /**
     * حساب البصمة لأمر إنتاج موجود وبنوده المخزنة
     */
    public function calculateExistingOrderFingerprint(ProductionOrder $order): string
    {
        $order->loadMissing('items');
        $items = [];
        foreach ($order->items as $item) {
            $items[] = [
                'color_id' => (string) $item->color_id,
                'size_id' => (string) $item->size_id,
                'product_variant_id' => (string) ($item->product_variant_id ?? ''),
                'planned_quantity' => (int) $item->planned_quantity,
            ];
        }

        $data = [
            'garment_model_id' => (string) $order->garment_model_id,
            'bill_of_material_id' => (string) $order->bill_of_material_id,
            'branch_id' => (string) $order->branch_id,
            'planned_start_date' => (string) $order->planned_start_date,
            'target_delivery_date' => (string) $order->target_delivery_date,
            'priority' => (string) $order->priority,
        ];

        return $this->calculateProductionOrderFingerprint($data, $items);
    }

    /**
     * إنشاء باترون هندسي جديد للموديل مع التحقق الصارم من سياق الشركة والملكية
     */
    public function createPattern(array $data): Pattern
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }
        if (!empty($data['tenant_id']) && (string)$data['tenant_id'] !== (string)$contextTenantId) {
            throw new InvalidArgumentException('أمان: تعارض في سياق الشركة.');
        }

        // التحقق من تبعية الموديل للشركة الموثقة
        $model = GarmentModel::where('tenant_id', $contextTenantId)
            ->where('id', $data['garment_model_id'])
            ->first();
        if (!$model) {
            throw new InvalidArgumentException('أمان: موديل الملابس غير موجود أو غير تابع للشركة الحالية.');
        }

        return Pattern::create([
            'tenant_id' => $contextTenantId,
            'garment_model_id' => $model->id,
            'pattern_code' => $data['pattern_code'] ?? ('PAT-' . strtoupper(bin2hex(random_bytes(3)))),
            'pattern_name' => $data['pattern_name'],
            'version' => $data['version'] ?? '1.0',
            'sample_size' => $data['sample_size'] ?? null,
            'usable_width_meters' => $data['usable_width_meters'] ?? 1.60,
            'grain_direction' => $data['grain_direction'] ?? 'straight',
            'relaxation_hours_required' => $data['relaxation_hours_required'] ?? 24.0,
            'estimated_shrinkage_percent' => $data['estimated_shrinkage_percent'] ?? 3.0,
            'notes' => $data['notes'] ?? null,
            'is_active' => $data['is_active'] ?? true,
        ]);
    }

    /**
     * إنشاء شجرة خامات ومكونات للموديل (Bill of Materials) مع بنودها
     */
    public function createBom(array $data, array $items): BillOfMaterial
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }
        if (!empty($data['tenant_id']) && (string)$data['tenant_id'] !== (string)$contextTenantId) {
            throw new InvalidArgumentException('أمان: تعارض في سياق الشركة.');
        }

        // التحقق من تبعية الموديل للشركة الموثقة
        $model = GarmentModel::where('tenant_id', $contextTenantId)
            ->where('id', $data['garment_model_id'])
            ->first();
        if (!$model) {
            throw new InvalidArgumentException('أمان: موديل الملابس غير موجود أو غير تابع للشركة الحالية.');
        }

        // التحقق من تبعية كافة الأصناف المخزنية لنفس الشركة
        foreach ($items as $item) {
            $invItem = InventoryItem::where('tenant_id', $contextTenantId)
                ->where('id', $item['inventory_item_id'])
                ->first();
            if (!$invItem) {
                throw new InvalidArgumentException('أمان: الصنف المخزني غير موجود أو غير تابع للشركة الحالية.');
            }
        }

        return DB::transaction(function () use ($data, $items, $contextTenantId, $model) {
            $totalEstimatedCost = 0.0;

            foreach ($items as $item) {
                $consumption = (float) $item['consumption_per_unit'];
                $unitCost = (float) ($item['unit_cost'] ?? 0.0);
                $wasteTolerance = (float) ($item['waste_tolerance_percent'] ?? 5.0);
                $totalEstimatedCost += ($consumption * (1 + $wasteTolerance / 100)) * $unitCost;
            }

            $bom = BillOfMaterial::create([
                'tenant_id' => $contextTenantId,
                'garment_model_id' => $model->id,
                'version' => $data['version'] ?? '1.0',
                'bom_code' => $data['bom_code'] ?? ('BOM-' . strtoupper(bin2hex(random_bytes(3)))),
                'name' => $data['name'],
                'status' => $data['status'] ?? 'draft',
                'total_estimated_cost_per_piece' => round($totalEstimatedCost, 4),
                'is_active' => $data['is_active'] ?? true,
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($items as $item) {
                BomItem::create([
                    'tenant_id' => $contextTenantId,
                    'bill_of_material_id' => $bom->id,
                    'inventory_item_id' => $item['inventory_item_id'],
                    'color_id' => $item['color_id'] ?? null,
                    'size_id' => $item['size_id'] ?? null,
                    'component_type' => $item['component_type'] ?? 'fabric',
                    'consumption_per_unit' => $item['consumption_per_unit'],
                    'unit_of_measure' => $item['unit_of_measure'] ?? 'm',
                    'waste_tolerance_percent' => $item['waste_tolerance_percent'] ?? 5.0,
                    'unit_cost' => $item['unit_cost'] ?? 0.0,
                    'notes' => $item['notes'] ?? null,
                ]);
            }

            return $bom->load('items');
        });
    }

    /**
     * اعتماد إصدار الـ BOM وأرشفة الإصدارات السابقة للموديل
     */
    public function approveBom(string $bomId): BillOfMaterial
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($bomId, $contextTenantId) {
            $bom = BillOfMaterial::where('tenant_id', $contextTenantId)
                ->where('id', $bomId)
                ->lockForUpdate()
                ->firstOrFail();

            // أرشفة أي BOM نشط سابق لنفس الموديل
            BillOfMaterial::where('tenant_id', $contextTenantId)
                ->where('garment_model_id', $bom->garment_model_id)
                ->where('id', '!=', $bomId)
                ->update(['is_active' => false]);

            $bom->status = 'approved';
            $bom->is_active = true;
            $bom->save();

            return $bom;
        });
    }

    /**
     * إنشاء أمر إنتاج وتشغيل جديد مع تفصيل الألوان والمقاسات وبصمة Idempotency دقيقة
     */
    public function createProductionOrder(array $data, array $items): ProductionOrder
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد. لا يمكن إنشاء أمر إنتاج دون سياق شركة موثق.');
        }
        if (!empty($data['tenant_id']) && (string)$data['tenant_id'] !== (string)$contextTenantId) {
            throw new InvalidArgumentException('أمان: تعارض في سياق الشركة. tenant_id الممرر لا يطابق الشركة الموثقة.');
        }
        $tenantId = $contextTenantId;
        $idempotencyKey = $data['idempotency_key'] ?? null;

        // التحقق من ملكية الموديل للشركة الموثقة
        $model = GarmentModel::where('tenant_id', $tenantId)->where('id', $data['garment_model_id'])->first();
        if (!$model) {
            throw new InvalidArgumentException('أمان: موديل الملابس غير موجود أو غير تابع للشركة الحالية.');
        }

        // التحقق من ملكية شجرة الخامات (BOM) إذا مررت
        if (!empty($data['bill_of_material_id'])) {
            $bom = BillOfMaterial::where('tenant_id', $tenantId)
                ->where('garment_model_id', $model->id)
                ->where('id', $data['bill_of_material_id'])
                ->where('status', 'approved')
                ->where('is_active', true)
                ->first();

            if (!$bom) {
                throw new InvalidArgumentException('يجب اختيار نسخة BOM معتمدة ونشطة تابعة لنفس موديل الملابس والشركة الحالية.');
            }
        }

        // التحقق من ملكية الفرع إذا مرر
        if (!empty($data['branch_id'])) {
            $branch = Branch::where('tenant_id', $tenantId)->where('id', $data['branch_id'])->first();
            if (!$branch) {
                throw new InvalidArgumentException('أمان: الفرع غير تابع للشركة الحالية.');
            }
        }

        // التحقق من صحة بنود أمر الإنتاج
        $totalPlanned = 0;
        foreach ($items as $item) {
            $qty = (int) $item['planned_quantity'];
            if ($qty <= 0) {
                throw new InvalidArgumentException('كمية البند المخططة يجب أن تكون أكبر من الصفر.');
            }
            $totalPlanned += $qty;
        }

        $incomingFingerprint = $this->calculateProductionOrderFingerprint($data, $items);

        // التحقق المسبق من مفتاح عدم التكرار (Idempotency)
        if ($idempotencyKey) {
            $existing = ProductionOrder::where('tenant_id', $tenantId)
                ->where('idempotency_key', $idempotencyKey)
                ->first();
            if ($existing) {
                $existingFingerprint = $this->calculateExistingOrderFingerprint($existing);
                if ($incomingFingerprint !== $existingFingerprint) {
                    throw new InvalidArgumentException('تعارض Idempotency: مفتاح عدم التكرار مستخدم مسبقاً بحقول أو كميات مختلفة (IdempotencyConflict).');
                }
                return $existing->load('items.color', 'items.size', 'garmentModel');
            }
        }

        try {
            return DB::transaction(function () use ($data, $items, $tenantId, $idempotencyKey, $totalPlanned) {
                try {
                    $order = ProductionOrder::create([
                        'tenant_id' => $tenantId,
                        'order_number' => $data['order_number'] ?? ('PO-PRD-' . date('Ym') . '-' . \App\Support\DocumentSuffix::make()),
                        'garment_model_id' => $data['garment_model_id'],
                        'bill_of_material_id' => $data['bill_of_material_id'] ?? null,
                        'branch_id' => $data['branch_id'] ?? null,
                        'customer_id' => $data['customer_id'] ?? null,
                        'sales_order_id' => $data['sales_order_id'] ?? null,
                        'responsible_person' => $data['responsible_person'] ?? null,
                        'planned_start_date' => $data['planned_start_date'] ?? date('Y-m-d'),
                        'target_delivery_date' => $data['target_delivery_date'] ?? date('Y-m-d', strtotime('+15 days')),
                        'total_planned_quantity' => $totalPlanned,
                        'total_cut_quantity' => 0,
                        'total_completed_quantity' => 0,
                        'total_scrapped_quantity' => 0,
                        'total_rework_quantity' => 0,
                        'status' => 'draft',
                        'priority' => $data['priority'] ?? 'normal',
                        'notes' => $data['notes'] ?? null,
                        'idempotency_key' => $idempotencyKey,
                    ]);
                } catch (QueryException $e) {
                    $isUniqueViolation = $e->getCode() == 23000 
                        || $e->getCode() === '23505' 
                        || stripos($e->getMessage(), 'unique') !== false 
                        || stripos($e->getMessage(), 'duplicate') !== false;
                    if ($idempotencyKey && $isUniqueViolation) {
                        throw new IdempotencyCollisionException($idempotencyKey, $tenantId);
                    }
                    throw $e;
                }

                foreach ($items as $item) {
                    ProductionOrderItem::create([
                        'tenant_id' => $tenantId,
                        'production_order_id' => $order->id,
                        'product_variant_id' => $item['product_variant_id'] ?? null,
                        'color_id' => $item['color_id'],
                        'size_id' => $item['size_id'],
                        'planned_quantity' => (int) $item['planned_quantity'],
                        'cut_quantity' => 0,
                        'completed_quantity' => 0,
                        'rejected_quantity' => 0,
                    ]);
                }

                return $order->load('items.color', 'items.size', 'garmentModel');
            });
        } catch (IdempotencyCollisionException $e) {
            $existing = ProductionOrder::where('tenant_id', $e->tenantId)
                ->where('idempotency_key', $e->idempotencyKey)
                ->first();
            if ($existing) {
                $existingFingerprint = $this->calculateExistingOrderFingerprint($existing);
                if ($incomingFingerprint !== $existingFingerprint) {
                    throw new InvalidArgumentException('تعارض Idempotency: مفتاح عدم التكرار مستخدم مسبقاً بحقول أو كميات مختلفة (IdempotencyConflict).');
                }
                return $existing->load('items.color', 'items.size', 'garmentModel');
            }
            throw $e;
        }
    }

    /**
     * اعتماد أمر الإنتاج
     */
    public function approveProductionOrder(string $orderId): ProductionOrder
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($orderId, $contextTenantId) {
            $order = ProductionOrder::where('tenant_id', $contextTenantId)
                ->where('id', $orderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status !== 'draft') {
                throw new Exception("أمر الإنتاج في حالة [{$order->status}] ولا يمكن اعتماده.");
            }

            // إذا كان أمر الإنتاج مرتبطاً بشجرة خامات (BOM)، يتم التحقق من المخزون وحجز الخامات إلكترونياً
            if (!empty($order->bill_of_material_id)) {
                $this->reserveBomMaterials($order->id);
            }

            $order->status = 'approved';
            $order->save();

            return $order->fresh(['items', 'garmentModel', 'billOfMaterial']);
        });
    }

    /**
     * احتساب متطلبات المواد الخام ومستلزمات الإنتاج من شجرة الـ BOM بدقة بحسب تفصيل الألوان والمقاسات
     */
    public function calculateBomRequirements(ProductionOrder $order): array
    {
        $tenantId = $order->tenant_id;
        if (empty($order->bill_of_material_id)) {
            return [];
        }

        $bom = BillOfMaterial::where('tenant_id', $tenantId)
            ->where('id', $order->bill_of_material_id)
            ->where('status', 'approved')
            ->where('is_active', true)
            ->with(['items.inventoryItem'])
            ->first();

        if (!$bom) {
            throw new InvalidArgumentException('شجرة الخامات (BOM) المرتبطة بأمر الإنتاج غير معتمدة أو غير نشطة.');
        }

        $orderItems = $order->items ?? ProductionOrderItem::where('production_order_id', $order->id)->get();
        $requirements = [];

        foreach ($bom->items as $bomItem) {
            $invItem = $bomItem->inventoryItem;
            if (!$invItem) {
                $invItem = InventoryItem::where('tenant_id', $tenantId)->find($bomItem->inventory_item_id);
            }
            if (!$invItem) {
                throw new InvalidArgumentException("صنف المخزون المرتبط بمكون BOM غير موجود أو غير تابع للشركة: {$bomItem->id}");
            }

            // احتساب إجمالي القطع المطلوبة المطابقة لقيد اللون والمقاس في الـ BOM
            $matchingQty = 0;
            foreach ($orderItems as $orderItem) {
                $colorMatch = empty($bomItem->color_id) || (string)$bomItem->color_id === (string)$orderItem->color_id;
                $sizeMatch = empty($bomItem->size_id) || (string)$bomItem->size_id === (string)$orderItem->size_id;
                if ($colorMatch && $sizeMatch) {
                    $matchingQty += (int)$orderItem->planned_quantity;
                }
            }

            if ($matchingQty <= 0) {
                continue;
            }

            $wasteFactor = 1.0 + ((float)($bomItem->waste_tolerance_percent ?? 0.0) / 100.0);
            $requiredQty = round($matchingQty * (float)$bomItem->consumption_per_unit * $wasteFactor, 4);

            $currentBalance = (float)$invItem->current_balance;
            $reservedBalance = (float)($invItem->reserved_balance ?? 0.0);
            $availableBalance = max(0.0, round($currentBalance - $reservedBalance, 4));

            $requirements[] = [
                'bom_item_id' => $bomItem->id,
                'inventory_item_id' => $invItem->id,
                'warehouse_id' => $invItem->warehouse_id,
                'item_code' => $invItem->code ?? $invItem->sku ?? $invItem->name,
                'item_name' => $invItem->name,
                'component_type' => $bomItem->component_type,
                'unit_of_measure' => $bomItem->unit_of_measure ?? $invItem->unit_of_measure,
                'matching_pieces' => $matchingQty,
                'consumption_per_unit' => (float)$bomItem->consumption_per_unit,
                'required_quantity' => $requiredQty,
                'current_balance' => $currentBalance,
                'reserved_balance' => $reservedBalance,
                'available_balance' => $availableBalance,
                'is_shortage' => $availableBalance < $requiredQty,
                'shortage_quantity' => $availableBalance < $requiredQty ? round($requiredQty - $availableBalance, 4) : 0.0,
                'is_fabric' => strtolower($bomItem->component_type ?? '') === 'fabric',
            ];
        }

        return $requirements;
    }

    /**
     * حجز مستلزمات الـ BOM إلكترونياً عند اعتماد أمر الإنتاج ومنع العجز (STRICT BLOCK)
     */
    public function reserveBomMaterials(string $productionOrderId): array
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($productionOrderId, $contextTenantId) {
            $order = ProductionOrder::where('tenant_id', $contextTenantId)
                ->where('id', $productionOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if (empty($order->bill_of_material_id)) {
                return [];
            }

            $requirements = $this->calculateBomRequirements($order);

            // التحقق الصارم من عدم وجود عجز في أي صنف (STRICT BLOCK)
            $shortages = array_filter($requirements, fn($r) => $r['is_shortage']);
            if (!empty($shortages)) {
                $shortageMessages = array_map(function ($s) {
                    return "الصنف {$s['item_code']} ({$s['item_name']}): المطلوب {$s['required_quantity']} {$s['unit_of_measure']}، المتاح حالياً بالمخزن {$s['available_balance']} (عجز: {$s['shortage_quantity']})";
                }, $shortages);

                throw new InvalidArgumentException(
                    "لا يمكن اعتماد أمر الإنتاج أو حجز الخامات لوجود عجز في مخزون مستلزمات الـ BOM:\n" . implode("\n", $shortageMessages)
                );
            }

            $reservedItems = [];
            foreach ($requirements as $req) {
                $invItem = InventoryItem::where('tenant_id', $contextTenantId)
                    ->where('id', $req['inventory_item_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                $invItem->increment('reserved_balance', $req['required_quantity']);
                $reservedItems[] = [
                    'inventory_item_id' => $invItem->id,
                    'reserved_quantity' => $req['required_quantity'],
                ];
            }

            return $reservedItems;
        });
    }

    /**
     * صرف مستلزمات وإكسسوارات الـ BOM للتشغيل مع حماية عدم التكرار واستبعاد القماش المنصرف في القص
     */
    public function issueBomMaterials(string $productionOrderId, array $options = []): array
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        $idempotencyKey = $options['idempotency_key'] ?? "BOM-ISSUE-{$productionOrderId}";
        $partialRatio = isset($options['partial_ratio']) ? max(0.01, min(1.0, (float)$options['partial_ratio'])) : 1.0;

        return DB::transaction(function () use ($productionOrderId, $contextTenantId, $idempotencyKey, $partialRatio, $options) {
            $order = ProductionOrder::where('tenant_id', $contextTenantId)
                ->where('id', $productionOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if (!in_array($order->status, ['approved', 'cutting', 'in_progress'], true)) {
                throw new InvalidArgumentException("لا يمكن صرف مستلزمات BOM لأمر إنتاج بحالة [{$order->status}].");
            }

            if (empty($order->bill_of_material_id)) {
                throw new InvalidArgumentException('أمر الإنتاج غير مرتبط بشجرة خامات (BOM) معتمدة.');
            }

            // التحقق من مفتاح عدم التكرار (Idempotency)
            $existingTxn = InventoryTransaction::where('tenant_id', $contextTenantId)
                ->where(function ($q) use ($idempotencyKey) {
                    $q->where('idempotency_key', $idempotencyKey)
                      ->orWhere('idempotency_key', 'like', "{$idempotencyKey}-%");
                })
                ->first();
            if ($existingTxn) {
                return [
                    'already_issued' => true,
                    'idempotency_key' => $idempotencyKey,
                    'message' => 'تم صرف مستلزمات هذا الأمر مسبقاً بنفس المفتاح.',
                ];
            }

            $requirements = $this->calculateBomRequirements($order);
            $issuedTransactions = [];

            foreach ($requirements as $req) {
                // قاعدة حرجة: القماش المنصرف في صالة القص لا يتم صرفه مرة ثانية عبر الـ BOM العام
                if ($req['is_fabric']) {
                    continue;
                }

                if (!empty($options['warehouse_id']) && (string)$req['warehouse_id'] !== (string)$options['warehouse_id']) {
                    continue;
                }

                $issueQty = round($req['required_quantity'] * $partialRatio, 4);
                if ($issueQty <= 0) {
                    continue;
                }

                $invItem = InventoryItem::where('tenant_id', $contextTenantId)
                    ->where('id', $req['inventory_item_id'])
                    ->lockForUpdate()
                    ->firstOrFail();

                // فك الحجز المسبق ليحل محله الخصم الفعلي
                $releaseReservedQty = min((float)$invItem->reserved_balance, $issueQty);
                if ($releaseReservedQty > 0) {
                    $invItem->decrement('reserved_balance', $releaseReservedQty);
                }

                // تسجيل الخصم المخزني الفعلي بحركة صرف إنتاج (production_issue)
                $itemTxnKey = "{$idempotencyKey}-{$req['bom_item_id']}";
                $txn = $this->inventoryService->recordTransaction([
                    'tenant_id' => $contextTenantId,
                    'inventory_item_id' => $invItem->id,
                    'warehouse_id' => $invItem->warehouse_id,
                    'quantity' => $issueQty,
                    'direction' => 'OUT',
                    'transaction_type' => 'production_issue',
                    'unit_cost' => (float)$invItem->average_cost,
                    'reference_type' => 'production_order',
                    'reference_id' => $order->id,
                    'reference_number' => $order->order_number,
                    'idempotency_key' => $itemTxnKey,
                    'notes' => "صرف مستلزمات تصنيع BOM [{$req['component_type']}] لأمر الإنتاج [{$order->order_number}]",
                ]);

                $issuedTransactions[] = [
                    'inventory_item_id' => $invItem->id,
                    'component_type' => $req['component_type'],
                    'quantity' => $issueQty,
                    'transaction_id' => $txn->id,
                ];
            }

            if ($order->status === 'approved') {
                $order->status = 'in_progress';
                if (empty($order->actual_start_date)) {
                    $order->actual_start_date = now()->toDateString();
                }
                $order->save();
            }

            return [
                'success' => true,
                'idempotency_key' => $idempotencyKey,
                'issued_items' => $issuedTransactions,
            ];
        });
    }

    /**
     * استلام المنتجات التامة بالمخزن عند اكتمال الإنتاج وتغذية أصناف الـ ProductVariant المعنية
     */
    public function receiveFinishedGoodsFromProduction(string $productionOrderId, array $completionData = []): array
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($productionOrderId, $completionData, $contextTenantId) {
            $order = ProductionOrder::where('tenant_id', $contextTenantId)
                ->where('id', $productionOrderId)
                ->with(['items.color', 'items.size', 'garmentModel', 'billOfMaterial'])
                ->lockForUpdate()
                ->firstOrFail();

            if (in_array($order->status, ['completed', 'cancelled'], true)) {
                throw new InvalidArgumentException("أمر الإنتاج في حالة [{$order->status}] ولا يمكن استلام منتجات تامة له.");
            }

            // مستودع المنتجات التامة المعتمد
            $warehouseId = $completionData['warehouse_id'] ?? null;
            $fgWarehouse = $warehouseId
                ? Warehouse::where('tenant_id', $contextTenantId)->where('id', $warehouseId)->where('type', 'finished_goods')->where('is_active', true)->first()
                : Warehouse::where('tenant_id', $contextTenantId)->where('type', 'finished_goods')->where('is_active', true)->orderBy('id')->first();

            if (!$fgWarehouse) {
                throw new InvalidArgumentException('لا يوجد مخزن منتجات تامة نشط لاستلام بضاعة الإنتاج.');
            }

            // مسار واحد فقط لدخول المنتج التام: إما محاضر فحص الجودة النهائية أو شاشة الاستلام،
            // وليس الاثنان معاً. كلاهما كان يزيد كمية الإنتاج المكتمل ويُدخل المخزون مرتين.
            $qcStocked = (float) DB::table('inventory_transactions')
                ->where('tenant_id', $contextTenantId)
                ->where('reference_type', 'quality_inspection')
                ->where('direction', 'IN')
                ->whereIn('reference_id', QualityInspection::where('tenant_id', $contextTenantId)
                    ->where('production_order_id', $order->id)
                    ->select('id'))
                ->sum('quantity');

            if ($qcStocked > 0) {
                throw new InvalidArgumentException('أمر الإنتاج هذا أُدخلت منتجاته التامة إلى المخزن من محاضر فحص الجودة بالفعل؛ لا يجوز استلامها مرة أخرى من شاشة استلام الإنتاج.');
            }

            // احتساب تكلفة القطعة الصناعية المعتمدة
            $costSheet = ProductionCostSheet::where('tenant_id', $contextTenantId)
                ->where('production_order_id', $order->id)
                ->where('status', 'approved')
                ->first();

            $unitCost = $costSheet && (float)$costSheet->cost_per_piece > 0
                ? (float)$costSheet->cost_per_piece
                : ($order->billOfMaterial ? (float)$order->billOfMaterial->total_estimated_cost_per_piece : 0.0);

            $receiptItems = [];
            $totalReceived = 0;

            foreach ($order->items as $orderItem) {
                $variant = null;
                if ($orderItem->product_variant_id) {
                    $variant = ProductVariant::where('tenant_id', $contextTenantId)->find($orderItem->product_variant_id);
                }
                if (!$variant && $order->garment_model_id) {
                    $variant = ProductVariant::where('tenant_id', $contextTenantId)
                        ->where('garment_model_id', $order->garment_model_id)
                        ->where('color_id', $orderItem->color_id)
                        ->where('size_id', $orderItem->size_id)
                        ->first();
                }

                if (!$variant) {
                    continue;
                }

                // ربط أو إنشاء صنف المنتج التام في مستودع المنتجات التامة
                $fgItem = InventoryItem::firstOrCreate(
                    [
                        'tenant_id' => $contextTenantId,
                        'warehouse_id' => $fgWarehouse->id,
                        'variant_id' => $variant->id,
                        'is_customer_owned' => false,
                    ],
                    [
                        'name' => ($order->garmentModel?->name ?? 'منتج') . ' - ' . ($orderItem->color?->name ?? '') . ' / ' . ($orderItem->size?->name ?? ''),
                        'code' => $variant->sku ?? ('FG-' . strtoupper(substr(uniqid(), -6))),
                        'barcode' => $variant->barcode,
                        'item_type' => 'finished_goods',
                        'unit_of_measure' => 'piece',
                        'current_balance' => 0,
                        'reserved_balance' => 0,
                        'average_cost' => $unitCost,
                        'is_active' => true,
                    ]
                );

                $qtyToReceive = isset($completionData['items'][$orderItem->id])
                    ? (int)$completionData['items'][$orderItem->id]
                    : max(0, (int)$orderItem->planned_quantity - (int)$orderItem->completed_quantity);

                if ($qtyToReceive <= 0) {
                    continue;
                }

                $idempotencyKey = "FG-REC-{$order->id}-{$orderItem->id}-" . ($orderItem->completed_quantity + $qtyToReceive);
                $txn = $this->inventoryService->recordTransaction([
                    'tenant_id' => $contextTenantId,
                    'inventory_item_id' => $fgItem->id,
                    'warehouse_id' => $fgWarehouse->id,
                    'quantity' => $qtyToReceive,
                    'direction' => 'IN',
                    'transaction_type' => 'production_receipt',
                    'unit_cost' => $unitCost,
                    'reference_type' => 'production_order',
                    'reference_id' => $order->id,
                    'reference_number' => $order->order_number,
                    'idempotency_key' => $idempotencyKey,
                    'notes' => "استلام منتج تام بالمخزن لأمر الإنتاج [{$order->order_number}]",
                ]);

                $orderItem->increment('completed_quantity', $qtyToReceive);
                $totalReceived += $qtyToReceive;

                $receiptItems[] = [
                    'order_item_id' => $orderItem->id,
                    'variant_id' => $variant->id,
                    'inventory_item_id' => $fgItem->id,
                    'quantity' => $qtyToReceive,
                    'transaction_id' => $txn->id,
                ];
            }

            $order->increment('total_completed_quantity', $totalReceived);
            if ($order->total_completed_quantity >= $order->total_planned_quantity) {
                $order->status = 'completed';
                $order->actual_completion_date = now()->toDateString();
            } else {
                $order->status = 'in_progress';
            }
            $order->save();

            return [
                'success' => true,
                'total_received' => $totalReceived,
                'production_order_status' => $order->status,
                'items' => $receiptItems,
            ];
        });
    }

    /**
     * إلغاء أمر الإنتاج مع فك حجز خامات الـ BOM وقيد حركات تسوية عكسية للخامات المنصرفة
     */
    public function cancelProductionOrder(string $productionOrderId, string $reason): ProductionOrder
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($productionOrderId, $reason, $contextTenantId) {
            $order = ProductionOrder::where('tenant_id', $contextTenantId)
                ->where('id', $productionOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status === 'cancelled') {
                return $order;
            }

            if ($order->status === 'completed') {
                throw new InvalidArgumentException('لا يمكن إلغاء أمر إنتاج مكتمل بالفعل وتم استلام بضاعته.');
            }

            // 1. فك حجز خامات الـ BOM غير المنصرفة
            if (!empty($order->bill_of_material_id)) {
                $requirements = $this->calculateBomRequirements($order);
                foreach ($requirements as $req) {
                    $invItem = InventoryItem::where('tenant_id', $contextTenantId)
                        ->where('id', $req['inventory_item_id'])
                        ->lockForUpdate()
                        ->first();

                    if ($invItem && (float)$invItem->reserved_balance > 0) {
                        $releaseQty = min((float)$invItem->reserved_balance, (float)$req['required_quantity']);
                        $invItem->decrement('reserved_balance', $releaseQty);
                    }
                }
            }

            // 2. قيد حركات مخزنية عكسية تعويضية للخامات والمستلزمات التي تم صرفها مسبقاً
            $issuedTxns = InventoryTransaction::where('tenant_id', $contextTenantId)
                ->where('reference_type', 'production_order')
                ->where('reference_id', $order->id)
                ->where('direction', 'OUT')
                ->where('transaction_type', 'production_issue')
                ->get();

            foreach ($issuedTxns as $issuedTxn) {
                $this->inventoryService->recordTransaction([
                    'tenant_id' => $contextTenantId,
                    'inventory_item_id' => $issuedTxn->inventory_item_id,
                    'warehouse_id' => $issuedTxn->warehouse_id,
                    'quantity' => (float)$issuedTxn->quantity,
                    'direction' => 'IN',
                    'transaction_type' => 'production_issue_reversal',
                    'unit_cost' => (float)$issuedTxn->unit_cost,
                    'reference_type' => 'production_order_cancellation',
                    'reference_id' => $order->id,
                    'reference_number' => $order->order_number,
                    'idempotency_key' => "PROD-REV-{$issuedTxn->id}",
                    'notes' => "إرجاع خامات بالمخزن لإلغاء أمر الإنتاج [{$order->order_number}]",
                ]);
            }

            $order->status = 'cancelled';
            $order->cancelled_at = now();
            $order->cancellation_reason = $reason;
            $order->save();

            return $order->fresh(['items', 'garmentModel']);
        });
    }

    /**
     * إنشاء وتثبيت مراحل خط الإنتاج الافتراضية للشركة إذا لم تكن موجودة
     */
    public function ensureDefaultStages(string $tenantId): void
    {
        $defaultStages = [
            ['stage_code' => 'cutting', 'name' => 'صالة القص', 'order_sequence' => 1, 'requires_qc' => true],
            ['stage_code' => 'assembly', 'name' => 'التجهيز والتجميع', 'order_sequence' => 2, 'requires_qc' => false],
            ['stage_code' => 'sewing', 'name' => 'خط الخياطة والتجميع', 'order_sequence' => 3, 'requires_qc' => true],
            ['stage_code' => 'finishing', 'name' => 'التشطيب وإزالة الخيوط', 'order_sequence' => 4, 'requires_qc' => false],
            ['stage_code' => 'ironing', 'name' => 'الكي بالبخار', 'order_sequence' => 5, 'requires_qc' => false],
            ['stage_code' => 'packing', 'name' => 'الفحص النهائي والتعبئة', 'order_sequence' => 6, 'requires_qc' => true],
            ['stage_code' => 'completed', 'name' => 'اكتملت بالكامل (جاهز للمخزن)', 'order_sequence' => 7, 'requires_qc' => false],
        ];

        foreach ($defaultStages as $stage) {
            ProductionStage::firstOrCreate(
                ['tenant_id' => $tenantId, 'stage_code' => $stage['stage_code']],
                $stage
            );
        }
    }

    /**
     * صالة القص: إنشاء أمر الفرش والقص، حساب استهلاك الأقمشة، صرف الخام عبر InventoryService، وتوليد بطاقات الحزم (Bundle Cards)
     */
    public function executeCuttingOrder(array $data, array $bundleConfigs = []): CuttingOrder
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($data, $bundleConfigs, $contextTenantId) {
            $prodOrder = ProductionOrder::where('tenant_id', $contextTenantId)
                ->where('id', $data['production_order_id'])
                ->lockForUpdate()
                ->firstOrFail();

            // التحقق من ملكية المستودع
            $warehouseId = $data['warehouse_id'];
            $warehouse = Warehouse::where('tenant_id', $contextTenantId)
                ->where('id', $warehouseId)
                ->first();
            if (!$warehouse) {
                throw new InvalidArgumentException('أمان: المستودع المحدد غير موجود أو غير تابع للشركة الحالية.');
            }

            // منع صرف خامات لأمر غير معتمد
            if (!in_array($prodOrder->status, ['approved', 'cutting', 'in_progress'])) {
                throw new Exception("لا يمكن صرف خامات أو تنفيذ قص لأمر إنتاج غير معتمد (الحالة الحالية: {$prodOrder->status}).");
            }

            $layLength = (float) $data['lay_length_meters'];
            $layersCount = (int) $data['layers_count'];
            $endLoss = (float) ($data['end_loss_meters'] ?? 0.0);
            $remnant = (float) ($data['remnant_meters'] ?? 0.0);

            // الاستهلاك النظري والفعلي
            $theoreticalMeters = round($layLength * $layersCount, 4);
            $actualMeters = round($theoreticalMeters + ($endLoss * $layersCount) + $remnant, 4);

            $fabricSource = $data['fabric_source'] ?? 'factory_owned';
            $fabricItemId = $data['fabric_inventory_item_id'] ?? null;
            $customerMaterialId = $data['customer_material_id'] ?? null;

            // Validate the source before creating the cutting document; stock movement follows document creation.
            $fabricItem = null;
            $fabricItemCost = 0.0;
            if ($fabricSource === 'factory_owned') {
                if (!$fabricItemId) {
                    throw new InvalidArgumentException('يجب تحديد صنف القماش عند الصرف من خامات المصنع.');
                }

                $fabricItem = InventoryItem::where('tenant_id', $contextTenantId)
                    ->whereKey($fabricItemId)
                    ->lockForUpdate()
                    ->first();

                if (!$fabricItem) {
                    throw new InvalidArgumentException('أمان: صنف القماش غير تابع للشركة الحالية.');
                }
                if ((string) $fabricItem->warehouse_id !== (string) $warehouseId) {
                    throw new InvalidArgumentException('المخزن المحدد لا يطابق مخزن صنف القماش.');
                }
                $fabricItemCost = (float) $fabricItem->average_cost;
            } elseif ($fabricSource === 'customer_deposit' && !$customerMaterialId) {
                throw new InvalidArgumentException('يجب تحديد محضر أمانة خامة العميل عند الصرف من خامات العملاء.');
            }

            $totalCutPieces = (int) ($data['total_cut_pieces'] ?? ($layersCount * count($prodOrder->items)));

            $assignedCutterId = $data['assigned_cutter_id'] ?? $data['employee_id'] ?? null;
            $cutterUnitRate = isset($data['cutter_unit_rate']) ? (float)$data['cutter_unit_rate'] : null;

            // إنشاء أمر القص
            $cuttingOrder = CuttingOrder::create([
                'tenant_id' => $contextTenantId,
                'cutting_order_number' => $data['cutting_order_number'] ?? ('CUT-' . date('Ym') . '-' . \App\Support\DocumentSuffix::make()),
                'production_order_id' => $prodOrder->id,
                'pattern_id' => $data['pattern_id'] ?? null,
                'table_number' => $data['table_number'] ?? 'Table-1',
                'fabric_inventory_item_id' => $fabricItemId,
                'fabric_source' => $fabricSource,
                'customer_material_id' => $customerMaterialId,
                'warehouse_id' => $warehouseId,
                'assigned_cutter_id' => $assignedCutterId,
                'cutter_unit_rate' => $cutterUnitRate,
                'fabric_color_id' => $data['fabric_color_id'] ?? null,
                'marker_name' => $data['marker_name'] ?? null,
                'usable_width_meters' => $data['usable_width_meters'] ?? 1.60,
                'lay_length_meters' => $layLength,
                'layers_count' => $layersCount,
                'marker_efficiency_percent' => $data['marker_efficiency_percent'] ?? 85.0,
                'actual_fabric_meters_used' => $actualMeters,
                'actual_fabric_kg_used' => $data['actual_fabric_kg_used'] ?? 0.0,
                'theoretical_fabric_meters' => $theoreticalMeters,
                'end_loss_meters' => $endLoss,
                'remnant_meters' => $remnant,
                'fabric_relaxation_hours_actual' => $data['fabric_relaxation_hours_actual'] ?? 0.0,
                'measured_shrinkage_percent' => $data['measured_shrinkage_percent'] ?? 0.0,
                'total_expected_pieces' => (int) ($data['total_expected_pieces'] ?? $totalCutPieces),
                'total_cut_pieces' => $totalCutPieces,
                'status' => 'cut_completed',
                'notes' => $data['notes'] ?? null,
            ]);

            // Record the material issue after the cutting document exists. This preserves the
            // immutable stock reference and makes actual material cost available to WIP costing.
            if ($fabricSource === 'factory_owned') {
                $this->inventoryService->recordTransaction([
                    'tenant_id' => $contextTenantId,
                    'inventory_item_id' => $fabricItem->id,
                    'warehouse_id' => $warehouseId,
                    'quantity' => $actualMeters,
                    'direction' => 'OUT',
                    'transaction_type' => 'production_issue',
                    'unit_cost' => $fabricItemCost,
                    'reference_type' => 'cutting_order',
                    'reference_id' => (string) $cuttingOrder->id,
                    'reference_number' => $cuttingOrder->cutting_order_number,
                    'idempotency_key' => 'CUTTING-ISSUE-' . $cuttingOrder->id,
                    'notes' => "صرف قماش لأمر القص وتغذية أمر الإنتاج [{$prodOrder->order_number}]",
                ]);
            } elseif ($fabricSource === 'customer_deposit') {
                $waste = ($endLoss * $layersCount) + $remnant;
                $this->inventoryService->consumeCustomerMaterial($customerMaterialId, $theoreticalMeters, $waste);
            }

            // احتساب وقيد أجر القطعة آلياً للمقصدار المسؤول
            if (!empty($assignedCutterId) && $totalCutPieces > 0) {
                try {
                    $pieceRate = \App\Models\PieceRate::where('tenant_id', $contextTenantId)
                        ->where(function ($q) use ($prodOrder) {
                            $q->where('garment_model_id', $prodOrder->garment_model_id)
                              ->orWhereNull('garment_model_id');
                        })
                        ->where(function ($q) {
                            $q->where('stage_name', 'cutting')
                              ->orWhere('operation_name', 'like', '%قص%');
                        })
                        ->where('is_active', true)
                        ->first();

                    $effectiveCutterRate = $cutterUnitRate !== null && $cutterUnitRate > 0
                        ? $cutterUnitRate
                        : ($pieceRate ? (float)$pieceRate->rate_per_piece : 0.75);

                    $cutterTotalEarnings = round($totalCutPieces * $effectiveCutterRate, 4);

                    \App\Models\PieceWorkLog::create([
                        'tenant_id' => $contextTenantId,
                        'employee_id' => $assignedCutterId,
                        'production_order_id' => $prodOrder->id,
                        'cutting_order_id' => $cuttingOrder->id,
                        'piece_rate_id' => $pieceRate?->id,
                        'stage_code' => 'cutting',
                        'operation_name' => 'قص وفرش الطبقات',
                        'cut_name' => ($prodOrder->order_number ?? 'أمر قص') . ' - ' . ($prodOrder->garmentModel?->name ?? 'قصة التشغيل'),
                        'work_date' => now()->toDateString(),
                        'started_at' => $cuttingOrder->created_at ?? now(),
                        'completed_at' => now(),
                        'completed_quantity' => $totalCutPieces,
                        'unit_rate' => $effectiveCutterRate,
                        'total_amount' => $cutterTotalEarnings,
                        'status' => 'approved',
                        'notes' => "تنفيذ أمر قص {$cuttingOrder->cutting_order_number} لطاولة {$cuttingOrder->table_number}",
                    ]);
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::warning('Auto piece-rate logging for cutter failed: ' . $e->getMessage());
                }
            }

            // Keep stock issue and WIP journal posting atomic; never hide accounting failures.
            if ($fabricSource === 'factory_owned' && $actualMeters > 0 && $fabricItemCost > 0) {
                $rawMatAmount = round($actualMeters * $fabricItemCost, 4);
                app(\App\Services\AccountingService::class)->postRawMaterialsIssue(
                    $contextTenantId,
                    $cuttingOrder,
                    $rawMatAmount
                );
            }

            // التأكد من توفر مراحل الإنتاج
            $this->ensureDefaultStages($contextTenantId);

            // توليد بطاقات الحزم (Bundle Cards)
            $bundleNumber = 1;
            if (!empty($bundleConfigs)) {
                foreach ($bundleConfigs as $bCfg) {
                    $bundleQty = (int) $bCfg['quantity'];
                    CuttingBundle::create([
                        'tenant_id' => $contextTenantId,
                        'bundle_code' => 'BND-' . date('Ym') . '-' . str_pad((string)$bundleNumber, 4, '0', STR_PAD_LEFT) . '-' . rand(10, 99),
                        'cutting_order_id' => $cuttingOrder->id,
                        'production_order_id' => $prodOrder->id,
                        'product_variant_id' => $bCfg['product_variant_id'] ?? null,
                        'bundle_number' => $bundleNumber++,
                        'color_id' => $bCfg['color_id'],
                        'size_id' => $bCfg['size_id'],
                        'quantity' => $bundleQty,
                        'current_stage_code' => 'cutting',
                        'status' => 'active',
                        'assigned_employee_id' => $bCfg['assigned_employee_id'] ?? null,
                        'work_group' => $bCfg['work_group'] ?? null,
                        'issue_date' => $bCfg['issue_date'] ?? date('Y-m-d'),
                        'due_date' => $bCfg['due_date'] ?? null,
                    ]);
                }
            } else {
                // تقسيم افتراضي على مقاسات وألوان أمر الإنتاج بحجم حزمة قياسي 20 قطعة
                foreach ($prodOrder->items as $pItem) {
                    $remaining = $layersCount;
                    while ($remaining > 0) {
                        $bundleQty = min($remaining, 20);
                        CuttingBundle::create([
                            'tenant_id' => $contextTenantId,
                            'bundle_code' => 'BND-' . date('Ym') . '-' . str_pad((string)$bundleNumber, 4, '0', STR_PAD_LEFT) . '-' . rand(10, 99),
                            'cutting_order_id' => $cuttingOrder->id,
                            'production_order_id' => $prodOrder->id,
                            'product_variant_id' => $pItem->product_variant_id,
                            'bundle_number' => $bundleNumber++,
                            'color_id' => $pItem->color_id,
                            'size_id' => $pItem->size_id,
                            'quantity' => $bundleQty,
                            'current_stage_code' => 'cutting',
                            'status' => 'active',
                            'issue_date' => date('Y-m-d'),
                        ]);
                        $remaining -= $bundleQty;
                    }
                    $pItem->cut_quantity += $layersCount;
                    $pItem->save();
                }
            }

            // تحديث حالة أمر الإنتاج وكمية القص الإجمالية
            $prodOrder->total_cut_quantity += $totalCutPieces;
            $prodOrder->status = 'in_progress';
            $prodOrder->actual_start_date = $prodOrder->actual_start_date ?? date('Y-m-d');
            $prodOrder->save();

            return $cuttingOrder->load('bundles');
        });
    }

    /**
     * نقل وتتبع الحزمة بين مراحل الإنتاج وتسجيل مدخلات ومخرجات كل مرحلة والعامل المسؤول
     */
    public function transferBundleStage(string $bundleId, string $toStageCode, array $operationData): BundleStageLog
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($bundleId, $toStageCode, $operationData, $contextTenantId) {
            $bundle = CuttingBundle::where('tenant_id', $contextTenantId)
                ->where('id', $bundleId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($bundle->status !== 'active' && $bundle->status !== 'rework') {
                throw new Exception("الحزمة [{$bundle->bundle_code}] في حالة [{$bundle->status}] ولا يمكن نقلها للتشغيل.");
            }

            $stage = ProductionStage::where('tenant_id', $contextTenantId)
                ->where('stage_code', $toStageCode)
                ->first();

            if (!$stage) {
                $stageNames = [
                    'cutting' => 'صالة القص',
                    'assembly' => 'التجهيز والتجميع',
                    'sewing' => 'خط الخياطة والتجميع',
                    'finishing' => 'التشطيب وإزالة الخيوط',
                    'ironing' => 'الكي بالبخار',
                    'packing' => 'الفحص النهائي والتعبئة',
                    'completed' => 'اكتملت بالكامل (جاهز للمخزن)',
                ];
                $stage = ProductionStage::firstOrCreate(
                    ['tenant_id' => $contextTenantId, 'stage_code' => $toStageCode],
                    [
                        'name' => $stageNames[$toStageCode] ?? $toStageCode,
                        'order_sequence' => $toStageCode === 'completed' ? 7 : 99,
                        'requires_qc' => false,
                    ]
                );
            }

            $inputQty = (int) ($operationData['input_quantity'] ?? $bundle->quantity);
            $acceptedQty = (int) ($operationData['output_accepted_quantity'] ?? $inputQty);
            $rejectedQty = (int) ($operationData['output_rejected_quantity'] ?? 0);
            $reworkQty = (int) ($operationData['rework_quantity'] ?? 0);
            $scrapQty = (int) ($operationData['scrap_quantity'] ?? 0);

            // Quantities come from the client: they can never exceed what the bundle holds,
            // and none may be negative (otherwise a piece-rate payout could be inflated).
            if ($inputQty <= 0 || $inputQty > (int) $bundle->quantity) {
                throw new InvalidArgumentException("الكمية المستلمة ({$inputQty}) يجب أن تكون أكبر من صفر ولا تتجاوز كمية الحزمة ({$bundle->quantity}).");
            }
            if (min($acceptedQty, $rejectedQty, $reworkQty, $scrapQty) < 0) {
                throw new InvalidArgumentException('لا يمكن إدخال كميات سالبة.');
            }

            // التحقق من اتساق الكميات ومنع التلاعب (Reconciliation)
            if ($acceptedQty + $rejectedQty + $reworkQty + $scrapQty !== $inputQty) {
                throw new InvalidArgumentException("مجموع الكميات (المقبول: {$acceptedQty} + المرفوض: {$rejectedQty} + إعادة التشغيل: {$reworkQty} + الهالك: {$scrapQty}) يجب أن يساوي الكمية المستلمة: {$inputQty}.");
            }

            // إذا كان هناك هالك نهائي، تخفيض كمية الحزمة وتحديث أمر الإنتاج
            if ($scrapQty > 0) {
                $bundle->quantity -= $scrapQty;
                ProductionOrder::where('tenant_id', $contextTenantId)
                    ->where('id', $bundle->production_order_id)
                    ->increment('total_scrapped_quantity', $scrapQty);
            }

            if ($reworkQty > 0) {
                ProductionOrder::where('tenant_id', $contextTenantId)
                    ->where('id', $bundle->production_order_id)
                    ->increment('total_rework_quantity', $reworkQty);
            }

            $bundle->current_stage_code = $toStageCode;
            $bundle->accepted_quantity = $acceptedQty;
            $bundle->rejected_quantity = $rejectedQty;
            $bundle->rework_quantity = $reworkQty;

            if (!empty($operationData['employee_id'])) {
                $bundle->assigned_employee_id = $operationData['employee_id'];
            }

            // لا تُقفل الحزمة كمنتج تام قبل فحص جودة نهائي معتمد: كان نقل المرحلة إلى
            // 'completed' يتجاوز الفحص تماماً ويُدخل بضاعة غير مفحوصة إلى عدّاد الإنتاج التام.
            if ($toStageCode === 'completed') {
                $passedInspection = QualityInspection::where('tenant_id', $contextTenantId)
                    ->where('cutting_bundle_id', $bundle->id)
                    ->where('decision', 'passed')
                    ->exists();

                if (!$passedInspection) {
                    throw new InvalidArgumentException("لا يمكن إقفال الحزمة ({$bundle->bundle_code}) كمنتج تام قبل تسجيل فحص جودة نهائي معتمد لها.");
                }
            }

            if (in_array($toStageCode, ['packing', 'completed'], true)) {
                $bundle->completion_date = now()->toDateString();
                if ($toStageCode === 'completed' && $acceptedQty > 0) {
                    ProductionOrder::where('tenant_id', $contextTenantId)
                        ->where('id', $bundle->production_order_id)
                        ->increment('total_completed_quantity', $acceptedQty);
                }
            }

            if ($bundle->quantity <= 0) {
                $bundle->status = 'scrapped';
            } elseif ($reworkQty > 0) {
                $bundle->status = 'rework';
            } elseif ($rejectedQty > 0) {
                $bundle->status = 'held_for_qc';
            } elseif (in_array($toStageCode, ['packing', 'completed'], true)) {
                $bundle->status = 'completed';
            } else {
                $bundle->status = 'active';
            }
            $bundle->save();

            // تسجيل حركة التشغيل في سجل المراحل
            $stageLog = BundleStageLog::create([
                'tenant_id' => $contextTenantId,
                'cutting_bundle_id' => $bundle->id,
                'production_stage_id' => $stage->id,
                'employee_id' => $operationData['employee_id'] ?? $bundle->assigned_employee_id,
                'operation_type' => $operationData['operation_type'] ?? 'transfer',
                'operator_name' => $operationData['operator_name'] ?? 'مشغل خط الإنتاج',
                'work_line' => $operationData['work_line'] ?? 'خط الإنتاج الرئيسي',
                'input_quantity' => $inputQty,
                'output_accepted_quantity' => $acceptedQty,
                'output_rejected_quantity' => $rejectedQty,
                'rework_quantity' => $reworkQty,
                'scrap_quantity' => $scrapQty,
                'notes' => $operationData['notes'] ?? null,
                'logged_at' => now(),
            ]);

            // احتساب وقيد أجر القطعة آلياً للعامل وربطه بالملف التعريفي ومسير الرواتب
            $workerId = $operationData['employee_id'] ?? $bundle->assigned_employee_id;
            if (!empty($workerId) && $acceptedQty > 0) {
                try {
                    $prodOrder = ProductionOrder::find($bundle->production_order_id);
                    $modelId = $prodOrder?->garment_model_id;

                    $pieceRate = null;
                    if ($modelId) {
                        $pieceRate = \App\Models\PieceRate::where('tenant_id', $contextTenantId)
                            ->where('garment_model_id', $modelId)
                            ->where(function ($q) use ($toStageCode) {
                                $q->where('stage_name', $toStageCode)
                                  ->orWhere('operation_name', 'like', "%{$toStageCode}%");
                            })
                            ->where('is_active', true)
                            ->first();
                    }

                    if (!$pieceRate) {
                        $pieceRate = \App\Models\PieceRate::where('tenant_id', $contextTenantId)
                            ->where(function ($q) use ($toStageCode) {
                                $q->where('stage_name', $toStageCode)
                                  ->orWhere('operation_name', 'like', "%{$toStageCode}%");
                            })
                            ->where('is_active', true)
                            ->first();
                    }

                    $rate = 0.0;
                    // The rate is never taken from the request; it comes from the configured piece rate.
                    if ($pieceRate) {
                        $rate = (float)$pieceRate->rate_per_piece;
                    } else {
                        $stageDefaults = [
                            'cutting' => 0.75,
                            'assembly' => 1.00,
                            'sewing' => 1.50,
                            'finishing' => 0.50,
                            'ironing' => 0.50,
                            'packing' => 0.50,
                        ];
                        $rate = $stageDefaults[$toStageCode] ?? 1.25;
                    }

                    $totalAmount = round($acceptedQty * $rate, 4);

                    $prodOrder = ProductionOrder::with('garmentModel')->find($bundle->production_order_id);
                    $stageNamesAr = [
                        'cutting' => 'صالة القص',
                        'assembly' => 'التجهيز والتجميع',
                        'sewing' => 'خط الخياطة',
                        'finishing' => 'التشطيب وإزالة الخيوط',
                        'ironing' => 'الكي بالبخار',
                        'packing' => 'الفحص النهائي والتعبئة',
                        'completed' => 'اكتملت بالكامل (جاهز للمخزن)',
                    ];
                    $stageName = $pieceRate?->operation_name ?? $stageNamesAr[$toStageCode] ?? $stage->name ?? $toStageCode;
                    $cutName = ($prodOrder?->order_number ?? 'أمر تشغيل') . ' - ' . ($prodOrder?->garmentModel?->name ?? 'قصة ' . $bundle->bundle_code);

                    \App\Models\PieceWorkLog::create([
                        'tenant_id' => $contextTenantId,
                        'employee_id' => $workerId,
                        'production_order_id' => $bundle->production_order_id,
                        'cutting_bundle_id' => $bundle->id,
                        'cutting_order_id' => $bundle->cutting_order_id,
                        'piece_rate_id' => $pieceRate?->id,
                        'stage_code' => $toStageCode,
                        'operation_name' => $stageName,
                        'cut_name' => $cutName,
                        'work_date' => now()->toDateString(),
                        'started_at' => $operationData['started_at'] ?? $bundle->updated_at ?? now(),
                        'completed_at' => $operationData['completed_at'] ?? now(),
                        'completed_quantity' => $acceptedQty,
                        'unit_rate' => $rate,
                        'total_amount' => $totalAmount,
                        'status' => 'approved',
                        'notes' => $operationData['notes'] ?? "تشغيل حزمة {$bundle->bundle_code} بمرحلة {$toStageCode}",
                    ]);
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::warning('Bundle transfer auto piece-rate log failed: ' . $e->getMessage());
                }
            }

            return $stageLog;
        });
    }

    /**
     * تسجيل فحص جودة رسمي لنقطة تفتيش محددة
     */
    public function recordQualityInspection(array $data, array $defects = []): QualityInspection
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }
        if (!empty($data['tenant_id']) && (string)$data['tenant_id'] !== (string)$contextTenantId) {
            throw new InvalidArgumentException('أمان: تعارض في سياق الشركة.');
        }
        $tenantId = $contextTenantId;
        $idempotencyKey = trim((string) ($data['idempotency_key'] ?? ''));
        $fingerprintPayload = $data;
        unset($fingerprintPayload['tenant_id'], $fingerprintPayload['idempotency_key']);
        ksort($fingerprintPayload);
        $idempotencyFingerprint = hash('sha256', json_encode(
            [$fingerprintPayload, $defects],
            JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
        ));

        return DB::transaction(function () use ($data, $defects, $tenantId, $idempotencyKey, $idempotencyFingerprint) {
            $inspectedQty = (int) $data['inspected_quantity'];
            $passedQty = (int) $data['passed_quantity'];
            $rejectedQty = (int) ($data['rejected_quantity'] ?? 0);
            $reworkQty = (int) ($data['rework_quantity'] ?? 0);

            if ($passedQty + $rejectedQty + $reworkQty !== $inspectedQty) {
                throw new InvalidArgumentException("مجموع كميات الفحص (المجاز: {$passedQty} + المرفوض: {$rejectedQty} + إعادة التشغيل: {$reworkQty}) لا يطابق إجمالي القطع المفحوصة: {$inspectedQty}.");
            }

            $prodOrder = ProductionOrder::where('tenant_id', $tenantId)
                ->where('id', $data['production_order_id'])
                ->lockForUpdate()
                ->firstOrFail();

            if ($idempotencyKey !== '') {
                $existingInspection = QualityInspection::where('tenant_id', $tenantId)
                    ->where('idempotency_key', $idempotencyKey)
                    ->lockForUpdate()
                    ->first();

                if ($existingInspection) {
                    if (!hash_equals((string) $existingInspection->idempotency_fingerprint, $idempotencyFingerprint)) {
                        throw new InvalidArgumentException('تعارض Idempotency: مفتاح فحص الجودة مستخدم مسبقاً لبيانات فحص مختلفة.');
                    }

                    return $existingInspection->load('defects');
                }
            }

            // Final-audit receipts must never push accepted finished goods beyond the order's remaining planned quantity.
            // The production-order row is already locked above, so concurrent inspections serialize this check.
            if (($data['inspection_type'] ?? 'inline') === 'final_audit' && $passedQty > 0) {
                $remainingPlanned = max(0, (int) $prodOrder->total_planned_quantity - (int) $prodOrder->total_completed_quantity);
                if ($passedQty > $remainingPlanned) {
                    throw new InvalidArgumentException("كمية الاستلام النهائي تتجاوز الكمية المتبقية لأمر الإنتاج. المتبقي: {$remainingPlanned}، المطلوب استلامه: {$passedQty}.");
                }
            }

            $decision = $data['decision'] ?? ($rejectedQty > 0 ? 'rejected' : ($reworkQty > 0 ? 'rework_required' : 'passed'));

            $inspection = QualityInspection::create([
                'tenant_id' => $tenantId,
                'inspection_number' => $data['inspection_number'] ?? ('QC-' . date('Ym') . '-' . \App\Support\DocumentSuffix::make()),
                'idempotency_key' => $idempotencyKey !== '' ? $idempotencyKey : null,
                'idempotency_fingerprint' => $idempotencyKey !== '' ? $idempotencyFingerprint : null,
                'production_order_id' => $prodOrder->id,
                'cutting_bundle_id' => $data['cutting_bundle_id'] ?? null,
                'production_stage_id' => $data['production_stage_id'] ?? null,
                'inspector_name' => $data['inspector_name'],
                'inspection_type' => $data['inspection_type'] ?? 'inline',
                'inspected_quantity' => $inspectedQty,
                'passed_quantity' => $passedQty,
                'rejected_quantity' => $rejectedQty,
                'rework_quantity' => $reworkQty,
                'decision' => $decision,
                'notes' => $data['notes'] ?? null,
            ]);

            // تسجيل بنود العيوب
            foreach ($defects as $defect) {
                QualityDefect::create([
                    'tenant_id' => $tenantId,
                    'quality_inspection_id' => $inspection->id,
                    'defect_type' => $defect['defect_type'],
                    'severity' => $defect['severity'] ?? 'minor',
                    'quantity' => (int) ($defect['quantity'] ?? 1),
                    'corrective_action' => $defect['corrective_action'] ?? null,
                ]);
            }

            // تحديث حالة الحزمة إن وجدت
            if (!empty($data['cutting_bundle_id'])) {
                $bundle = CuttingBundle::where('tenant_id', $tenantId)
                    ->where('id', $data['cutting_bundle_id'])
                    ->lockForUpdate()
                    ->first();
                if ($bundle) {
                    if ($decision === 'rework_required') {
                        $bundle->status = 'rework';
                        $prodOrder->increment('total_rework_quantity', $reworkQty);
                    } elseif ($decision === 'rejected') {
                        $bundle->quantity = max(0, $bundle->quantity - $rejectedQty);
                        $bundle->status = $bundle->quantity <= 0 ? 'scrapped' : 'held_for_qc';
                        $prodOrder->increment('total_scrapped_quantity', $rejectedQty);
                    } elseif ($decision === 'passed' && ($data['inspection_type'] ?? '') === 'final_audit') {
                        $bundle->status = 'completed';
                        $bundle->current_stage_code = 'completed';
                    } elseif ($decision === 'passed') {
                        $bundle->status = 'active';
                    }

                    if ($rejectedQty > 0 && $decision !== 'rejected') {
                        $bundle->quantity = max(0, $bundle->quantity - $rejectedQty);
                        $bundle->status = $bundle->quantity <= 0 ? 'scrapped' : 'held_for_qc';
                        $prodOrder->increment('total_scrapped_quantity', $rejectedQty);
                    }

                    $bundle->save();
                }
            }

            // تسجيل إدخال الهالك / الخردة في مخزن الهالك إذا تم تمرير scrap_inventory_item_id
            if (!empty($data['scrap_inventory_item_id']) && $rejectedQty > 0) {
                $scrapItem = InventoryItem::where('tenant_id', $tenantId)
                    ->where('id', $data['scrap_inventory_item_id'])
                    ->first();
                if (!$scrapItem) {
                    throw new InvalidArgumentException('أمان: صنف مخزن الهالك غير تابع للشركة الحالية.');
                }

                $this->inventoryService->recordTransaction([
                    'tenant_id' => $tenantId,
                    'inventory_item_id' => $data['scrap_inventory_item_id'],
                    'quantity' => $rejectedQty,
                    'direction' => 'IN',
                    'transaction_type' => 'scrap',
                    'reference_type' => 'quality_inspection',
                    'reference_id' => $inspection->id,
                    'reference_number' => $inspection->inspection_number,
                    'notes' => "إثبات خردة وهالك فحص الجودة لمحضر [{$inspection->inspection_number}] لأمر الإنتاج [{$prodOrder->order_number}]",
                ]);
            }

            // إذا كان هذا فحصاً نهائياً معتمداً (Final Audit): إدخال المنتجات السليمة لمخزن المنتج التام
            if (($data['inspection_type'] ?? '') === 'final_audit' && $passedQty > 0) {
                $prodOrder->total_completed_quantity += $passedQty;

                // تحديث حالة أمر الإنتاج إذا اكتملت كافة الكميات المخططة
                if ($prodOrder->total_completed_quantity >= $prodOrder->total_planned_quantity) {
                    $prodOrder->status = 'completed';
                    $prodOrder->actual_completion_date = date('Y-m-d');
                }
                $prodOrder->save();

                // تحديث المخزون للمنتج النهائي إذا توفر inventory_item_id للمنتج التام
                if (!empty($data['finished_goods_inventory_item_id'])) {
                    $fgItem = InventoryItem::where('tenant_id', $tenantId)
                        ->where('id', $data['finished_goods_inventory_item_id'])
                        ->first();
                    if (!$fgItem) {
                        throw new InvalidArgumentException('أمان: صنف المنتج التام غير تابع للشركة الحالية.');
                    }

                    // Finished goods must use an approved production cost, not the moving average of the stock item.
                    $costSheet = ProductionCostSheet::where('tenant_id', $tenantId)
                        ->where('production_order_id', $prodOrder->id)
                        ->where('status', 'approved')
                        ->lockForUpdate()
                        ->first();

                    if (!$costSheet || (int) $costSheet->total_produced_pieces <= 0 || (float) $costSheet->cost_per_piece <= 0) {
                        throw new InvalidArgumentException('يجب اعتماد بطاقة التكلفة الصناعية الفعلية لأمر الإنتاج قبل استلام المنتج التام محاسبياً.');
                    }

                    $unitCost = round((float) $costSheet->cost_per_piece, 4);
                    $receiptCost = round($passedQty * $unitCost, 4);

                    $this->inventoryService->recordTransaction([
                        'tenant_id' => $tenantId,
                        'inventory_item_id' => $data['finished_goods_inventory_item_id'],
                        'quantity' => $passedQty,
                        'unit_cost' => $unitCost,
                        'direction' => 'IN',
                        'transaction_type' => 'production_receipt',
                        'reference_type' => 'quality_inspection',
                        'reference_id' => $inspection->id,
                        'reference_number' => $inspection->inspection_number,
                        'idempotency_key' => 'QC-FG-RECEIPT-' . $inspection->id,
                        'notes' => "استلام منتج تام لمحضر الجودة [{$inspection->inspection_number}] لأمر الإنتاج [{$prodOrder->order_number}]",
                    ]);

                    app(\App\Services\AccountingService::class)->postFinishedGoodsReceipt(
                        $tenantId,
                        $prodOrder,
                        $inspection,
                        $receiptCost,
                        $passedQty
                    );
                }
            }

            return $inspection->load('defects');
        });
    }

    /**
     * استخراج مؤشرات الأداء الصناعي والهالك ونسب العيوب لأمر الإنتاج
     */
    public function getProductionMetrics(string $productionOrderId): array
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        $order = ProductionOrder::where('tenant_id', $contextTenantId)
            ->with(['items', 'cuttingOrders', 'bundles', 'qualityInspections.defects'])
            ->findOrFail($productionOrderId);

        $totalPlanned = $order->total_planned_quantity;
        $totalCut = $order->total_cut_quantity;
        $totalCompleted = $order->total_completed_quantity;
        $totalScrapped = $order->total_scrapped_quantity;
        $totalRework = $order->total_rework_quantity;

        $completionRate = $totalPlanned > 0 ? round(($totalCompleted / $totalPlanned) * 100, 2) : 0;
        $scrapRate = $totalCut > 0 ? round(($totalScrapped / $totalCut) * 100, 2) : 0;

        $defectStats = [];
        foreach ($order->qualityInspections as $insp) {
            foreach ($insp->defects as $defect) {
                $type = $defect->defect_type;
                $defectStats[$type] = ($defectStats[$type] ?? 0) + $defect->quantity;
            }
        }

        return [
            'order_number' => $order->order_number,
            'status' => $order->status,
            'total_planned_quantity' => $totalPlanned,
            'total_cut_quantity' => $totalCut,
            'total_completed_quantity' => $totalCompleted,
            'total_scrapped_quantity' => $totalScrapped,
            'total_rework_quantity' => $totalRework,
            'completion_rate_percent' => $completionRate,
            'scrap_rate_percent' => $scrapRate,
            'defects_breakdown' => $defectStats,
        ];
    }

    /**
     * إلغاء أمر القص واسترجاع أرصدة الأقمشة المصروفة إلى المخازن أو أرصدة أمانات العملاء وتحديث الحزم
     */
    public function cancelCuttingOrder(string $cuttingOrderId, string $reason): CuttingOrder
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($cuttingOrderId, $reason, $contextTenantId) {
            $cuttingOrder = CuttingOrder::where('tenant_id', $contextTenantId)
                ->where('id', $cuttingOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($cuttingOrder->status === 'cancelled') {
                throw new InvalidArgumentException('أمر القص ملغى بالفعل مسبقاً.');
            }

            // فحص الحزم المرتبطة: إذا بدأت مراحل الخياطة أو التجميع المتقدمة لا يمكن الإلغاء بدون تسوية
            $hasAdvancedBundles = CuttingBundle::where('tenant_id', $contextTenantId)
                ->where('cutting_order_id', $cuttingOrder->id)
                ->whereNotIn('current_stage_code', ['cutting', 'assembly'])
                ->exists();

            if ($hasAdvancedBundles) {
                throw new InvalidArgumentException('لا يمكن إلغاء أمر القص نظراً لانتقال بعض الحزم إلى مراحل تشغيل متقدمة بخطوط الإنتاج.');
            }

            // Reverse the exact immutable issue snapshot; current average cost may have changed since dispatch.
            if ($cuttingOrder->fabric_source === 'factory_owned' && (float)$cuttingOrder->actual_fabric_meters_used > 0 && $cuttingOrder->fabric_inventory_item_id) {
                $originalIssue = InventoryTransaction::where('tenant_id', $contextTenantId)
                    ->where('reference_type', 'cutting_order')
                    ->where('reference_id', $cuttingOrder->id)
                    ->where('direction', 'OUT')
                    ->where('transaction_type', 'production_issue')
                    ->lockForUpdate()
                    ->first();

                if (!$originalIssue) {
                    throw new InvalidArgumentException('لا يمكن إلغاء أمر القص بأمان: حركة صرف الخامة الأصلية غير مرتبطة بسجل الأمر. يلزم إجراء مطابقة مخزنية أولاً.');
                }

                if (abs((float) $originalIssue->quantity - (float) $cuttingOrder->actual_fabric_meters_used) > 0.0001) {
                    throw new InvalidArgumentException('لا يمكن إلغاء أمر القص بأمان: كمية حركة الصرف الأصلية لا تطابق كمية الأمر.');
                }

                $originalJournal = JournalEntry::where('tenant_id', $contextTenantId)
                    ->where('reference_type', 'cutting_order_issue')
                    ->where('reference_id', $cuttingOrder->id)
                    ->where('status', 'posted')
                    ->lockForUpdate()
                    ->first();

                if (!$originalJournal || abs((float) $originalJournal->total_debit - (float) $originalIssue->total_cost) > 0.01) {
                    throw new InvalidArgumentException('لا يمكن إلغاء أمر القص بأمان: قيد تكلفة الخامات الأصلي غير موجود أو لا يطابق دفتر المخزون. يلزم إجراء مطابقة محاسبية أولاً.');
                }

                $this->inventoryService->recordTransaction([
                    'tenant_id' => $contextTenantId,
                    'inventory_item_id' => $originalIssue->inventory_item_id,
                    'warehouse_id' => $originalIssue->warehouse_id,
                    'quantity' => (float) $originalIssue->quantity,
                    'direction' => 'IN',
                    'transaction_type' => 'cutting_reversal',
                    'unit_cost' => (float) $originalIssue->unit_cost,
                    'reference_type' => 'cutting_order',
                    'reference_id' => (string) $cuttingOrder->id,
                    'reference_number' => $cuttingOrder->cutting_order_number,
                    'idempotency_key' => 'CUTTING-REVERSAL-' . $cuttingOrder->id,
                    'notes' => "استرجاع قماش لإلغاء أمر القص [{$cuttingOrder->cutting_order_number}]. سبب الإلغاء: {$reason}",
                ]);

                app(\App\Services\AccountingService::class)->postRawMaterialsIssueReversal(
                    $contextTenantId,
                    $cuttingOrder,
                    (float) $originalJournal->total_debit,
                    $reason
                );
            } elseif ($cuttingOrder->fabric_source === 'customer_deposit' && $cuttingOrder->customer_material_id) {
                // استرجاع رصيد أمانة العميل
                $custMaterial = CustomerMaterial::where('tenant_id', $contextTenantId)
                    ->where('id', $cuttingOrder->customer_material_id)
                    ->lockForUpdate()
                    ->first();
                if ($custMaterial) {
                    $theoretical = (float) $cuttingOrder->theoretical_fabric_meters;
                    $waste = (float) max(0, (float)$cuttingOrder->actual_fabric_meters_used - $theoretical);
                    $custMaterial->consumed_meters = max(0, (float)$custMaterial->consumed_meters - $theoretical);
                    $custMaterial->waste_meters = max(0, (float)$custMaterial->waste_meters - $waste);
                    $received = (float) ($custMaterial->received_meters ?? $custMaterial->total_meters ?? 0);
                    $custMaterial->remaining_meters = max(0, $received - (float)$custMaterial->consumed_meters - (float)$custMaterial->waste_meters);
                    $custMaterial->save();
                }
            }

            // تحديث الحزم إلى ملغاة
            CuttingBundle::where('tenant_id', $contextTenantId)
                ->where('cutting_order_id', $cuttingOrder->id)
                ->update(['status' => 'cancelled']);

            // تعديل كميات أمر الإنتاج الإجمالية
            if ($cuttingOrder->production_order_id) {
                $prodOrder = ProductionOrder::where('tenant_id', $contextTenantId)
                    ->where('id', $cuttingOrder->production_order_id)
                    ->lockForUpdate()
                    ->first();
                if ($prodOrder) {
                    $prodOrder->total_cut_quantity = max(0, $prodOrder->total_cut_quantity - (int)$cuttingOrder->total_cut_pieces);
                    $prodOrder->save();
                }
            }

            $cuttingOrder->status = 'cancelled';
            $cuttingOrder->cancelled_at = now();
            $cuttingOrder->cancellation_reason = $reason;
            $cuttingOrder->save();

            return $cuttingOrder->load('bundles');
        });
    }

    /**
     * إسناد الحزمة لعامل أو وردية معينة وتحديد مواعيد التسليم
     */
    public function assignBundle(string $bundleId, array $data): CuttingBundle
    {
        $contextTenantId = app()->bound('current_tenant_id') ? app('current_tenant_id') : null;
        if (empty($contextTenantId)) {
            throw new InvalidArgumentException('أمان: سياق الشركة غير محدد.');
        }

        return DB::transaction(function () use ($bundleId, $data, $contextTenantId) {
            $bundle = CuttingBundle::where('tenant_id', $contextTenantId)
                ->where('id', $bundleId)
                ->lockForUpdate()
                ->firstOrFail();

            if (!empty($data['employee_id'])) {
                $employee = \App\Models\Employee::where('tenant_id', $contextTenantId)
                    ->where('id', $data['employee_id'])
                    ->firstOrFail();
                $bundle->assigned_employee_id = $employee->id;
            }

            if (isset($data['work_group'])) {
                $bundle->work_group = $data['work_group'];
            }
            if (isset($data['issue_date'])) {
                $bundle->issue_date = $data['issue_date'];
            }
            if (isset($data['due_date'])) {
                $bundle->due_date = $data['due_date'];
            }

            $bundle->save();

            return $bundle->load(['assignedEmployee', 'productionOrder.garmentModel', 'color', 'size']);
        });
    }
}
