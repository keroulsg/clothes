<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\CuttingBundle;
use App\Models\InventoryItem;
use App\Models\ProductionOrder;
use App\Models\QualityInspection;
use App\Services\ProductionService;
use Exception;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class QualityInspectionController extends Controller
{
    public function __construct(
        protected ProductionService $productionService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $query = QualityInspection::where('tenant_id', $tenantId)
            ->with(['productionOrder.garmentModel', 'cuttingBundle', 'productionStage', 'defects']);
        $user = $request->user();
        if ($user && $user->role !== 'company_owner') {
            $branchIds = $user->assignedBranchIds();
            $query->whereHas('productionOrder', fn ($productionQuery) => $productionQuery->whereIn('branch_id', $branchIds))
                ->where(function ($bundleQuery) use ($branchIds) {
                    $bundleQuery->whereDoesntHave('cuttingBundle.productionOrder')
                        ->orWhereHas('cuttingBundle.productionOrder', fn ($productionQuery) => $productionQuery->whereIn('branch_id', $branchIds));
                })
                ->where(function ($bundleQuery) use ($branchIds) {
                    $bundleQuery->whereDoesntHave('cuttingBundle.cuttingOrder.warehouse')
                        ->orWhereHas('cuttingBundle.cuttingOrder.warehouse', fn ($warehouseQuery) => $warehouseQuery->whereIn('branch_id', $branchIds));
                });
        }

        if ($request->has('production_order_id')) {
            $query->where('production_order_id', $request->query('production_order_id'));
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('created_at', 'desc')->get(),
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $tenantId = app('current_tenant_id');
        $validated = $request->validate([
            'production_order_id' => 'required|uuid',
            'cutting_bundle_id' => 'nullable|uuid',
            'production_stage_id' => 'nullable|uuid',
            'inspector_name' => 'required|string',
            'inspection_type' => 'required|in:inline,end_of_line,final_audit',
            'inspected_quantity' => 'required|integer|min:1',
            'passed_quantity' => 'required|integer|min:0',
            'rejected_quantity' => 'nullable|integer|min:0',
            'rework_quantity' => 'nullable|integer|min:0',
            'decision' => 'nullable|string',
            'notes' => 'nullable|string',
            'finished_goods_inventory_item_id' => 'nullable|uuid',
            'scrap_inventory_item_id' => 'nullable|uuid',
            'defects' => 'nullable|array',
            'defects.*.defect_type' => 'required|string',
            'defects.*.severity' => 'nullable|string',
            'defects.*.quantity' => 'required|integer|min:1',
            'defects.*.corrective_action' => 'nullable|string',
        ]);

        $prodOrder = ProductionOrder::withoutGlobalScopes()->find($validated['production_order_id']);
        if (!$prodOrder || $prodOrder->tenant_id !== $tenantId) {
            return response()->json([
                'success' => false,
                'error' => 'CrossTenantAccessDenied',
                'message' => 'أمان: أمر الإنتاج غير تابع لشركتك.',
            ], 403);
        }

        $user = $request->user();
        $assignedBranchIds = $user?->assignedBranchIds() ?? [];
        $enforceBranchScope = $user && $user->role !== 'company_owner';
        if ($enforceBranchScope && !in_array($prodOrder->branch_id, $assignedBranchIds, true)) {
            return response()->json([
                'success' => false,
                'error' => 'BranchAccessDenied',
                'message' => 'لا يمكنك فحص أمر إنتاج تابع لفرع غير معيّن لحسابك.',
            ], 403);
        }

        if (!empty($validated['cutting_bundle_id'])) {
            $bundle = CuttingBundle::withoutGlobalScopes()->find($validated['cutting_bundle_id']);
            if (!$bundle || $bundle->tenant_id !== $tenantId) {
                return response()->json([
                    'success' => false,
                    'error' => 'CrossTenantAccessDenied',
                    'message' => 'أمان: بطاقة الحزمة غير تابعة لشركتك.',
                ], 403);
            }
            if ($bundle->production_order_id !== $prodOrder->id) {
                return response()->json([
                    'success' => false,
                    'error' => 'ProductionOrderMismatch',
                    'message' => 'حزمة القص لا تتبع أمر الإنتاج المحدد للفحص.',
                ], 422);
            }
            if ($enforceBranchScope) {
                $bundle->loadMissing('cuttingOrder');
                $bundleWarehouse = $bundle->cuttingOrder
                    ? \App\Models\Warehouse::withoutGlobalScopes()->find($bundle->cuttingOrder->warehouse_id)
                    : null;
                if (
                    !$bundleWarehouse
                    || !$prodOrder->branch_id
                    || $bundleWarehouse->branch_id !== $prodOrder->branch_id
                    || !in_array($bundleWarehouse->branch_id, $assignedBranchIds, true)
                ) {
                    return response()->json([
                        'success' => false,
                        'error' => 'BranchAccessDenied',
                        'message' => 'لا يمكنك فحص حزمة تابعة لفرع غير معيّن لحسابك.',
                    ], 403);
                }
            }
        }

        if (!empty($validated['finished_goods_inventory_item_id'])) {
            $fgItem = InventoryItem::withoutGlobalScopes()->find($validated['finished_goods_inventory_item_id']);
            if (!$fgItem || $fgItem->tenant_id !== $tenantId) {
                return response()->json([
                    'success' => false,
                    'error' => 'CrossTenantAccessDenied',
                    'message' => 'أمان: صنف المنتج التام غير تابع لشركتك.',
                ], 403);
            }
            if ($enforceBranchScope) {
                $fgWarehouse = \App\Models\Warehouse::withoutGlobalScopes()->find($fgItem->warehouse_id);
                if (!$fgWarehouse || $fgWarehouse->branch_id !== $prodOrder->branch_id || !in_array($fgWarehouse->branch_id, $assignedBranchIds, true)) {
                    return response()->json([
                        'success' => false,
                        'error' => 'BranchAccessDenied',
                        'message' => 'لا يمكنك استخدام مخزن منتج تام تابع لفرع غير معيّن لحسابك.',
                    ], 403);
                }
            }
        }

        if (!empty($validated['scrap_inventory_item_id'])) {
            $scrapItem = InventoryItem::withoutGlobalScopes()->find($validated['scrap_inventory_item_id']);
            if (!$scrapItem || $scrapItem->tenant_id !== $tenantId) {
                return response()->json([
                    'success' => false,
                    'error' => 'CrossTenantAccessDenied',
                    'message' => 'أمان: صنف مخزن الهالك/الخردة غير تابع لشركتك.',
                ], 403);
            }
            if ($enforceBranchScope) {
                $scrapWarehouse = \App\Models\Warehouse::withoutGlobalScopes()->find($scrapItem->warehouse_id);
                if (!$scrapWarehouse || $scrapWarehouse->branch_id !== $prodOrder->branch_id || !in_array($scrapWarehouse->branch_id, $assignedBranchIds, true)) {
                    return response()->json([
                        'success' => false,
                        'error' => 'BranchAccessDenied',
                        'message' => 'لا يمكنك استخدام مخزن هالك تابع لفرع غير معيّن لحسابك.',
                    ], 403);
                }
            }
        }

        try {
            $data = $validated;
            $data['tenant_id'] = $tenantId;
            $defects = $validated['defects'] ?? [];

            $inspection = $this->productionService->recordQualityInspection($data, $defects);

            return response()->json([
                'success' => true,
                'message' => 'تم تسجيل تقرير فحص الجودة وتحديث أمر الإنتاج والحزمة بنجاح.',
                'data' => $inspection,
            ], 201);
        } catch (Exception $e) {
            return response()->json([
                'success' => false,
                'message' => \App\Support\SafeExceptionMessage::for($e),
            ], 422);
        }
    }
}
