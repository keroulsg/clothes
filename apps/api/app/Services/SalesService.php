<?php

namespace App\Services;

use App\Support\DocumentNumber;
use App\Models\AuditLog;
use App\Models\ChartOfAccount;
use App\Models\CreditNote;
use App\Models\Customer;
use App\Models\GarmentModel;
use App\Models\InventoryItem;
use App\Models\PaymentVoucher;
use App\Models\PaymentVoucherAllocation;
use App\Models\PosSession;
use App\Models\ProductVariant;
use App\Models\Quotation;
use App\Models\QuotationItem;
use App\Models\SalesCarton;
use App\Models\SalesDeliveryItem;
use App\Models\SalesDeliveryNote;
use App\Models\SalesInvoice;
use App\Models\SalesInvoiceItem;
use App\Models\SalesOrder;
use App\Models\SalesOrderItem;
use App\Models\SalesReturn;
use App\Models\SalesReturnItem;
use App\Models\Tenant;
use App\Models\Warehouse;
use Exception;
use Illuminate\Support\Facades\DB;
use InvalidArgumentException;

class SalesService
{
    public function __construct(
        protected InventoryService $inventoryService
    ) {}

    /**
     * إنشاء عرض سعر رسمي للعميل
     */
    public function createQuotation(array $data): Quotation
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($data, $tenantId) {
            $customerId = $data['customer_id'] ?? null;
            if (!empty($customerId)) {
                Customer::where('tenant_id', $tenantId)->findOrFail($customerId);
            } elseif (!empty($data['customer_name'])) {
                $cName = trim($data['customer_name']);
                if ($cName !== 'Walk-in Retail Customer' && $cName !== 'عميل نقدي - منفذ بيع المصنع') {
                    $foundCust = Customer::where('tenant_id', $tenantId)->where('name', $cName)->first();
                    if (!$foundCust) {
                        $custCount = Customer::where('tenant_id', $tenantId)->count() + 101;
                        $foundCust = Customer::create([
                            'tenant_id' => $tenantId,
                            'name' => $cName,
                            'code' => 'CUST-' . $custCount,
                            'customer_type' => 'wholesale',
                            'is_active' => true,
                        ]);
                    }
                    $customerId = $foundCust->id;
                }
            }

            $tenant = Tenant::find($tenantId);
            $taxSettings = $tenant?->settings['tax'] ?? ['enabled' => false, 'rate' => 0.0];
            $defaultTaxRate = (!empty($taxSettings['enabled']) && isset($taxSettings['rate'])) ? (float) $taxSettings['rate'] : 0.0;

            $subtotal = 0;
            $taxTotal = 0;

            foreach ($data['items'] as $item) {
                if (!empty($item['variant_id'])) {
                    ProductVariant::where('tenant_id', $tenantId)->findOrFail($item['variant_id']);
                }
                $qty = (float) $item['quantity'];
                $price = (float) $item['unit_price'];
                $taxRate = isset($item['tax_rate']) ? (float) $item['tax_rate'] : (isset($data['tax_rate']) ? (float) $data['tax_rate'] : $defaultTaxRate);

                $itemSubtotal = round($qty * $price, 4);
                $itemTax = round($itemSubtotal * ($taxRate / 100), 4);

                $subtotal += $itemSubtotal;
                $taxTotal += $itemTax;
            }

            $discount = isset($data['discount_amount']) ? (float) $data['discount_amount'] : 0.0;
            if ($discount < 0) {
                throw new InvalidArgumentException('قيمة الخصم لا يمكن أن تكون سالبة.');
            }
            // الخصم لا يتجاوز قيمة البضاعة والضريبة، وإلا اختل توازن قيد اليومية
            $discount = min($discount, round($subtotal + $taxTotal, 4));
            $total = max(0, round($subtotal + $taxTotal - $discount, 4));

            $quotation = Quotation::create([
                'tenant_id' => $tenantId,
                'quotation_number' => $data['quotation_number'] ?? DocumentNumber::next(null, 'quotation', 'QT'),
                'customer_id' => $customerId,
                'customer_name' => $data['customer_name'],
                'status' => 'draft',
                'subtotal' => $subtotal,
                'tax_amount' => $taxTotal,
                'discount_amount' => $discount,
                'total_amount' => $total,
                'valid_until' => $data['valid_until'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                $qty = (float) $item['quantity'];
                $price = (float) $item['unit_price'];
                $taxRate = isset($item['tax_rate']) ? (float) $item['tax_rate'] : (isset($data['tax_rate']) ? (float) $data['tax_rate'] : $defaultTaxRate);
                $itemSubtotal = round($qty * $price, 4);
                $itemTax = round($itemSubtotal * ($taxRate / 100), 4);

                QuotationItem::create([
                    'tenant_id' => $tenantId,
                    'quotation_id' => $quotation->id,
                    'variant_id' => $item['variant_id'] ?? null,
                    'description' => $item['description'] ?? 'Garment Item',
                    'quantity' => $qty,
                    'unit_price' => $price,
                    'tax_rate' => $taxRate,
                    'tax_amount' => $itemTax,
                    'total_price' => round($itemSubtotal + $itemTax, 4),
                ]);
            }

            return $quotation->load('items');
        });
    }

    /**
     * إنشاء أمر بيع مع التحقق من بيانات الأصناف
     */
    public function createSalesOrder(array $data): SalesOrder
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($data, $tenantId) {
            $customerId = $data['customer_id'] ?? null;
            if (!empty($customerId)) {
                Customer::where('tenant_id', $tenantId)->findOrFail($customerId);
            } elseif (!empty($data['customer_name'])) {
                $cName = trim($data['customer_name']);
                if ($cName !== 'Walk-in Retail Customer' && $cName !== 'عميل نقدي - منفذ بيع المصنع') {
                    $foundCust = Customer::where('tenant_id', $tenantId)->where('name', $cName)->first();
                    if (!$foundCust) {
                        $custCount = Customer::where('tenant_id', $tenantId)->count() + 101;
                        $foundCust = Customer::create([
                            'tenant_id' => $tenantId,
                            'name' => $cName,
                            'code' => 'CUST-' . $custCount,
                            'customer_type' => 'wholesale',
                            'is_active' => true,
                        ]);
                    }
                    $customerId = $foundCust->id;
                }
            }
            if (!empty($data['warehouse_id'])) {
                Warehouse::where('tenant_id', $tenantId)->findOrFail($data['warehouse_id']);
            }
            if (!empty($data['quotation_id'])) {
                Quotation::where('tenant_id', $tenantId)->findOrFail($data['quotation_id']);
            }

            foreach ($data['items'] as $item) {
                ProductVariant::where('tenant_id', $tenantId)->findOrFail($item['variant_id']);
            }

            $tenant = Tenant::find($tenantId);
            $taxSettings = $tenant?->settings['tax'] ?? ['enabled' => false, 'rate' => 0.0];
            $defaultTaxRate = (!empty($taxSettings['enabled']) && isset($taxSettings['rate'])) ? (float) $taxSettings['rate'] : 0.0;

            $subtotal = 0;
            $taxTotal = 0;

            foreach ($data['items'] as $item) {
                $qty = (float) $item['ordered_quantity'];
                $price = (float) $item['unit_price'];
                $taxRate = isset($item['tax_rate']) ? (float) $item['tax_rate'] : (isset($data['tax_rate']) ? (float) $data['tax_rate'] : $defaultTaxRate);

                $itemSubtotal = round($qty * $price, 4);
                $itemTax = round($itemSubtotal * ($taxRate / 100), 4);

                $subtotal += $itemSubtotal;
                $taxTotal += $itemTax;
            }

            $discount = isset($data['discount_amount']) ? (float) $data['discount_amount'] : 0.0;
            $total = max(0, round($subtotal + $taxTotal - $discount, 4));

            $order = SalesOrder::create([
                'tenant_id' => $tenantId,
                'order_number' => $data['order_number'] ?? DocumentNumber::next(null, 'sales_order', 'SO'),
                'customer_id' => $customerId,
                'customer_name' => $data['customer_name'],
                'quotation_id' => $data['quotation_id'] ?? null,
                'warehouse_id' => $data['warehouse_id'] ?? Warehouse::where('tenant_id', $tenantId)->where('type', 'finished_goods')->where('is_active', true)->orderBy('id')->value('id'),
                'order_type' => $data['order_type'] ?? 'wholesale',
                'status' => $data['status'] ?? 'confirmed',
                'payment_status' => 'unpaid',
                'subtotal' => $subtotal,
                'tax_amount' => $taxTotal,
                'discount_amount' => $discount,
                'total_amount' => $total,
                'expected_delivery_date' => $data['expected_delivery_date'] ?? null,
                'delivery_address' => $data['delivery_address'] ?? null,
                'notes' => $data['notes'] ?? null,
            ]);

            foreach ($data['items'] as $item) {
                $qty = (float) $item['ordered_quantity'];
                $price = (float) $item['unit_price'];
                $taxRate = isset($item['tax_rate']) ? (float) $item['tax_rate'] : 0.0;
                $itemSubtotal = round($qty * $price, 4);
                $itemTax = round($itemSubtotal * ($taxRate / 100), 4);

                SalesOrderItem::create([
                    'tenant_id' => $tenantId,
                    'sales_order_id' => $order->id,
                    'variant_id' => $item['variant_id'],
                    'inventory_item_id' => $item['inventory_item_id'] ?? null,
                    'ordered_quantity' => $qty,
                    'reserved_quantity' => 0,
                    'fulfilled_quantity' => 0,
                    'unit_price' => $price,
                    'tax_rate' => $taxRate,
                    'tax_amount' => $itemTax,
                    'total_price' => round($itemSubtotal + $itemTax, 4),
                ]);
            }

            return $order->load('items');
        });
    }

    /**
     * حجز المخزون لأمر البيع لمنع البيع المزدوج دون السماح برصيد سالب
     */
    public function reserveOrderStock(string $salesOrderId): SalesOrder
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($salesOrderId, $tenantId) {
            $order = SalesOrder::where('tenant_id', $tenantId)
                ->where('id', $salesOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status === 'fulfilled' || $order->status === 'cancelled') {
                throw new InvalidArgumentException("لا يمكن حجز مخزون لأمر بيع بحالة {$order->status}");
            }

            if (!$order->warehouse_id) {
                $warehouse = Warehouse::where('tenant_id', $tenantId)
                    ->where('type', 'finished_goods')
                    ->where('is_active', true)
                    ->orderBy('id')
                    ->first();

                if (!$warehouse) {
                    throw new InvalidArgumentException('يجب تحديد مخزن صالح قبل حجز المخزون.');
                }

                $order->warehouse_id = $warehouse->id;
                $order->save();
            }

            foreach ($order->items as $item) {
                $inventoryItem = InventoryItem::where('tenant_id', $tenantId)
                    ->where('variant_id', $item->variant_id)
                    ->where('warehouse_id', $order->warehouse_id)
                    ->where('is_customer_owned', false)
                    ->lockForUpdate()
                    ->first();

                if (!$inventoryItem) {
                    throw new InvalidArgumentException(
                        "لا يوجد سجل مخزني للصنف [{$item->variant_id}] في المخزن المحدد. سجّل الاستلام أو الإنتاج أولاً."
                    );
                }

                $needed = (float) $item->ordered_quantity - (float) $item->reserved_quantity;
                if ($needed > 0) {
                    $onHand = (float) $inventoryItem->current_balance;
                    $alreadyReserved = (float) ($inventoryItem->reserved_balance ?? 0);
                    $available = max(0, $onHand - $alreadyReserved);

                    if ($available < $needed) {
                        throw new InvalidArgumentException(
                            "المخزون غير كافٍ للصنف [{$inventoryItem->name}]. المتاح للحجز: [{$available}]، المطلوب: [{$needed}]."
                        );
                    }

                    $item->reserved_quantity += $needed;
                    $item->inventory_item_id = $inventoryItem->id;
                    $item->save();

                    $inventoryItem->reserved_balance = ($inventoryItem->reserved_balance ?? 0) + $needed;
                    $inventoryItem->save();
                }
            }

            $order->status = 'reserved';
            $order->save();

            return $order->fresh(['items.variant.garmentModel', 'items.variant.size', 'items.variant.color', 'customer', 'warehouse']);
        });
    }

    /**
     * تنفيذ أمر البيع وصرف البضاعة التامة وإصدار فاتورة المبيعات الرسمية
     */
    public function fulfillOrder(string $salesOrderId): SalesInvoice
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($salesOrderId, $tenantId) {
            $order = SalesOrder::where('tenant_id', $tenantId)
                ->where('id', $salesOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status === 'fulfilled' || $order->status === 'cancelled') {
                throw new InvalidArgumentException("أمر البيع مكتمل أو ملغي مسبقاً");
            }

            $targetWarehouseId = $order->warehouse_id;
            if (!$targetWarehouseId) {
                throw new InvalidArgumentException('أمر البيع غير مرتبط بمستودع محدد؛ أعد حجز المخزون قبل التسليم.');
            }

            Warehouse::where('tenant_id', $tenantId)
                ->where('id', $targetWarehouseId)
                ->where('is_active', true)
                ->firstOrFail();

            // الفاتورة تُبنى من الكميات المسلَّمة فعلاً، لا من إجمالي أمر البيع:
            // التسليم الجزئي كان يُفوتر بكامل قيمة الأمر.
            $invoiceSubtotal = 0.0;
            $invoiceTax = 0.0;
            $fulfilLines = [];

            foreach ($order->items as $item) {
                $qtyToFulfill = (float) $item->ordered_quantity - (float) $item->fulfilled_quantity;
                if ($qtyToFulfill <= 0) {
                    continue;
                }

                $orderedQty = (float) $item->ordered_quantity;
                $lineSubtotal = round($qtyToFulfill * (float) $item->unit_price, 4);
                $lineTax = $orderedQty > 0
                    ? round((float) $item->tax_amount * ($qtyToFulfill / $orderedQty), 4)
                    : 0.0;

                $invoiceSubtotal += $lineSubtotal;
                $invoiceTax += $lineTax;

                $fulfilLines[$item->id] = [
                    'quantity' => $qtyToFulfill,
                    'subtotal' => $lineSubtotal,
                    'tax' => $lineTax,
                ];
            }

            $invoiceSubtotal = round($invoiceSubtotal, 4);
            $invoiceTax = round($invoiceTax, 4);

            // حصة هذه الفاتورة من خصم أمر البيع بنسبة قيمتها
            $invoiceDiscount = 0.0;
            if ((float) $order->subtotal > 0 && (float) $order->discount_amount > 0) {
                $invoiceDiscount = round((float) $order->discount_amount * ($invoiceSubtotal / (float) $order->subtotal), 4);
            }
            $invoiceTotal = round(max(0, $invoiceSubtotal + $invoiceTax - $invoiceDiscount), 4);

            if (empty($fulfilLines)) {
                throw new InvalidArgumentException('لا توجد كميات متبقية للتسليم في أمر البيع هذا.');
            }

            // إنشاء فاتورة المبيعات
            $invoice = SalesInvoice::create([
                'tenant_id' => $tenantId,
                'invoice_number' => DocumentNumber::next(null, 'sales_invoice', 'INV'),
                'sales_order_id' => $order->id,
                'warehouse_id' => $targetWarehouseId,
                'customer_id' => $order->customer_id,
                'customer_name' => $order->customer_name,
                'invoice_type' => 'standard',
                'status' => 'issued',
                'payment_method' => 'credit',
                'subtotal' => $invoiceSubtotal,
                'tax_amount' => $invoiceTax,
                'discount_amount' => $invoiceDiscount,
                'total_amount' => $invoiceTotal,
                'paid_amount' => 0,
                'balance_due' => $invoiceTotal,
                'invoice_date' => now()->toDateString(),
                'due_date' => now()->addDays(30)->toDateString(),
            ]);

            foreach ($order->items as $item) {
                $qtyToFulfill = $item->ordered_quantity - $item->fulfilled_quantity;
                if ($qtyToFulfill <= 0) continue;

                $inventoryItem = InventoryItem::where('tenant_id', $tenantId)
                    ->where('id', $item->inventory_item_id)
                    ->where('warehouse_id', $targetWarehouseId)
                    ->where('is_customer_owned', false)
                    ->lockForUpdate()
                    ->first();

                if (!$inventoryItem) {
                    throw new InvalidArgumentException("سجل مخزون الصنف [{$item->variant_id}] غير موجود في مستودع أمر البيع؛ أعد الحجز من المستودع الصحيح.");
                }

                $reservedForThisLine = (float) $item->reserved_quantity;
                $inventoryReserved = (float) ($inventoryItem->reserved_balance ?? 0);
                $onHand = (float) $inventoryItem->current_balance;
                if (
                    $reservedForThisLine < $qtyToFulfill
                    || $inventoryReserved < $qtyToFulfill
                    || $onHand < $qtyToFulfill
                ) {
                    throw new InvalidArgumentException(
                        "لا يوجد مخزون محجوز/فعلي كافٍ لتسليم الصنف [{$inventoryItem->name}]. حجز السطر: [{$reservedForThisLine}]، إجمالي المحجوز: [{$inventoryReserved}]، الرصيد: [{$onHand}]، المطلوب: [{$qtyToFulfill}]."
                    );
                }

                // تسجيل حركة صرف مخزني رسمية عبر محرك المخزون؛ لا يتم إنشاء مخزون تلقائياً.
                $this->inventoryService->recordTransaction([
                        'tenant_id' => $tenantId,
                        'inventory_item_id' => $inventoryItem->id,
                        'warehouse_id' => $inventoryItem->warehouse_id,
                        'quantity' => $qtyToFulfill,
                        'direction' => 'OUT',
                        'transaction_type' => 'sales_delivery',
                        'unit_cost' => $inventoryItem->average_cost,
                        'reference_type' => 'sales_orders',
                        'reference_id' => $order->id,
                        'idempotency_key' => 'SO-DELIV-' . $order->id . '-' . $item->id,
                    'consume_reserved' => true,
                ]);

                $inventoryItem->reserved_balance = $inventoryReserved - $qtyToFulfill;
                $inventoryItem->save();

                $item->fulfilled_quantity += $qtyToFulfill;
                $item->reserved_quantity = max(0, (float) $item->reserved_quantity - $qtyToFulfill);
                $item->save();

                SalesInvoiceItem::create([
                    'tenant_id' => $tenantId,
                    'sales_invoice_id' => $invoice->id,
                    'variant_id' => $item->variant_id,
                    'inventory_item_id' => $inventoryItem->id,
                    'description' => 'Delivery for ' . $order->order_number,
                    'quantity' => $qtyToFulfill,
                    'unit_price' => $item->unit_price,
                    'tax_rate' => $item->tax_rate,
                    'tax_amount' => $fulfilLines[$item->id]['tax'],
                    'total_price' => round($fulfilLines[$item->id]['subtotal'] + $fulfilLines[$item->id]['tax'], 4),
                ]);
            }

            $order->status = 'fulfilled';
            $order->save();

            // Credit invoices must hit the ledger (Dr receivables, Cr revenue and VAT).
            // Runs inside this transaction: if posting fails, the fulfilment rolls back too.
            app(AccountingService::class)->postSalesInvoice($invoice);

            return $invoice->load('items');
        });
    }

    /**
     * نقطة البيع السريعة لمكتب ومعرض المصنع (Factory Outlet POS Sale)
     */
    public function processPosSale(array $data): SalesInvoice
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($data, $tenantId) {
            // إعادة إرسال نفس عملية البيع (نفس المفتاح) تُرجع الإيصال الأصلي بدل إصدار فاتورة ثانية
            $idempotencyKey = $data['idempotency_key'] ?? request()?->header('X-Idempotency-Key');
            if ($idempotencyKey) {
                $existingPosInvoice = SalesInvoice::where('tenant_id', $tenantId)
                    ->where('idempotency_key', $idempotencyKey)
                    ->lockForUpdate()
                    ->first();
                if ($existingPosInvoice) {
                    return $existingPosInvoice;
                }
            }

            $sessionId = $data['pos_session_id'] ?? null;
            $session = null;
            if ($sessionId) {
                $session = PosSession::where('tenant_id', $tenantId)
                    ->where('id', $sessionId)
                    ->lockForUpdate()
                    ->first();
            }

            $tenant = Tenant::findOrFail($tenantId);
            $taxSettings = $tenant->settings['tax'] ?? ['enabled' => false, 'rate' => 0.0];
            $defaultTaxRate = (!empty($taxSettings['enabled']) && isset($taxSettings['rate']))
                ? (float) $taxSettings['rate']
                : 0.0;

            $subtotal = 0.0;
            $taxTotal = 0.0;
            $totalCogs = 0.0;

            foreach ($data['items'] as $item) {
                $qty = (float) $item['quantity'];
                $price = (float) $item['unit_price'];
                $taxRate = isset($item['tax_rate']) ? (float) $item['tax_rate'] : $defaultTaxRate;

                $itemSubtotal = round($qty * $price, 4);
                $itemTax = round($itemSubtotal * ($taxRate / 100), 4);

                $subtotal += $itemSubtotal;
                $taxTotal += $itemTax;
            }

            $discount = isset($data['discount_amount']) ? (float) $data['discount_amount'] : 0.0;
            $total = max(0, round($subtotal + $taxTotal - $discount, 4));

            $posWarehouse = !empty($data['warehouse_id'])
                ? Warehouse::where('tenant_id', $tenantId)->where('id', $data['warehouse_id'])->where('is_active', true)->firstOrFail()
                : Warehouse::where('tenant_id', $tenantId)
                    ->where('is_active', true)
                    ->where('type', 'finished_goods')
                    ->orderBy('id')
                    ->first();

            if (!$posWarehouse) {
                throw new InvalidArgumentException('لا يوجد مستودع منتجات تامة نشط لنقطة البيع. اختر مستودعاً صالحاً قبل البيع.');
            }
            $posWarehouseId = $posWarehouse->id;

            $invoice = SalesInvoice::create([
                'tenant_id' => $tenantId,
                'invoice_number' => DocumentNumber::next(null, 'pos_sale', 'POS'),
                'customer_id' => $data['customer_id'] ?? null,
                'customer_name' => $data['customer_name'] ?? 'Walk-in Retail Customer',
                'warehouse_id' => $posWarehouseId,
                'invoice_type' => 'pos_receipt',
                'status' => 'paid',
                'payment_method' => $data['payment_method'] ?? 'cash',
                'subtotal' => $subtotal,
                'tax_amount' => $taxTotal,
                'discount_amount' => $discount,
                'total_amount' => $total,
                'paid_amount' => $total,
                'balance_due' => 0,
                'invoice_date' => now()->toDateString(),
                'due_date' => now()->toDateString(),
                'notes' => ($discount > 0 ? "خصم نقدي مباشر للعميل: {$discount} ج.م | " : '') . ($data['notes'] ?? 'Factory Outlet Immediate Checkout'),
                'idempotency_key' => $idempotencyKey,
            ]);

            foreach ($data['items'] as $item) {
                $qty = (float) $item['quantity'];
                $price = (float) $item['unit_price'];
                $taxRate = isset($item['tax_rate']) ? (float) $item['tax_rate'] : (isset($data['tax_rate']) ? (float) $data['tax_rate'] : $defaultTaxRate);
                $itemSubtotal = round($qty * $price, 4);
                $itemTax = round($itemSubtotal * ($taxRate / 100), 4);

                // إيجاد الصنف وخصم رصيده فورياً من دفتر المخازن بالمخزن المحدد
                $inventoryItem = InventoryItem::where('tenant_id', $tenantId)
                    ->where('variant_id', $item['variant_id'])
                    ->where('warehouse_id', $posWarehouseId)
                    ->where('is_customer_owned', false)
                    ->lockForUpdate()
                    ->first();

                if (!$inventoryItem) {
                    throw new InvalidArgumentException(
                        "لا يوجد سجل مخزني للصنف المطلوب بيعه [{$item['variant_id']}]. سجّل الاستلام أو الإنتاج أولاً."
                    );
                }

                $onHand = (float) $inventoryItem->current_balance;
                $reserved = (float) ($inventoryItem->reserved_balance ?? 0);
                $available = max(0, $onHand - $reserved);
                if ($available < $qty) {
                    throw new InvalidArgumentException(
                        "المخزون غير كافٍ للصنف [{$inventoryItem->name}]. المتاح للبيع: [{$available}]، المطلوب: [{$qty}]."
                    );
                }

                $totalCogs = round($totalCogs + ($qty * (float) $inventoryItem->average_cost), 4);

                $this->inventoryService->recordTransaction([
                    'tenant_id' => $tenantId,
                    'inventory_item_id' => $inventoryItem->id,
                    'warehouse_id' => $inventoryItem->warehouse_id,
                    'quantity' => $qty,
                    'direction' => 'OUT',
                    'transaction_type' => 'pos_sale',
                    'unit_cost' => $inventoryItem->average_cost,
                    'reference_type' => 'sales_invoices',
                    'reference_id' => $invoice->id,
                    'idempotency_key' => 'POS-' . $invoice->id . '-' . $inventoryItem->id,
                ]);

                SalesInvoiceItem::create([
                    'tenant_id' => $tenantId,
                    'sales_invoice_id' => $invoice->id,
                    'variant_id' => $item['variant_id'],
                    'inventory_item_id' => $inventoryItem->id,
                    'description' => $item['description'] ?? 'Retail Item',
                    'quantity' => $qty,
                    'unit_price' => $price,
                    'tax_rate' => $taxRate,
                    'tax_amount' => $itemTax,
                    'total_price' => round($itemSubtotal + $itemTax, 4),
                ]);
            }

            if ($session) {
                $session->total_sales += $total;
                $session->save();
            }

            // Post the complete POS transaction to the general ledger atomically.
            $accounting = app(AccountingService::class);
            $cashMapping = ($data['payment_method'] ?? 'cash') === 'cash' ? 'default_cash' : 'default_bank';
            $cashAccount = $accounting->getMappedAccount($tenantId, $cashMapping);
            $revenueAccount = $accounting->getMappedAccount($tenantId, 'sales_revenue');
            $journalLines = [
                ['account_id' => $cashAccount->id, 'debit' => $total, 'credit' => 0],
                ['account_id' => $revenueAccount->id, 'debit' => $discount, 'credit' => 0],
                ['account_id' => $revenueAccount->id, 'debit' => 0, 'credit' => $subtotal],
            ];

            if ($taxTotal > 0) {
                $taxAccount = $accounting->getMappedAccount($tenantId, 'sales_tax_payable');
                $journalLines[] = ['account_id' => $taxAccount->id, 'debit' => 0, 'credit' => $taxTotal];
            }

            if ($totalCogs > 0) {
                $cogsAccount = $accounting->getMappedAccount($tenantId, 'cogs');
                $inventoryAccount = $accounting->getMappedAccount($tenantId, 'finished_goods_inventory');
                $journalLines[] = ['account_id' => $cogsAccount->id, 'debit' => $totalCogs, 'credit' => 0];
                $journalLines[] = ['account_id' => $inventoryAccount->id, 'debit' => 0, 'credit' => $totalCogs];
            }

            $accounting->createJournalEntry([
                'entry_number' => 'JE-POS-' . $invoice->invoice_number,
                'entry_date' => now()->toDateString(),
                'description' => "ترحيل عملية نقطة البيع للفاتورة {$invoice->invoice_number}",
                'reference_type' => 'sales_invoices',
                'reference_id' => $invoice->id,
                'lines' => $journalLines,
            ]);

            return $invoice->load([
                'tenant',
                'customer',
                'items.variant.garmentModel',
                'items.variant.size',
                'items.variant.color',
            ]);
        });
    }

    /**
     * تسجيل إذن تسليم وشحن وتعبئة كراتين لأمر بيع
     */
    public function createDeliveryNote(array $data): SalesDeliveryNote
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($data, $tenantId) {
            $order = SalesOrder::where('tenant_id', $tenantId)->findOrFail($data['sales_order_id']);

            if ($order->status === 'cancelled') {
                throw new InvalidArgumentException("لا يمكن إصدار إذن تسليم وشحن لأمر بيع ملغي.");
            }

            if (!empty($data['warehouse_id'])) {
                Warehouse::where('tenant_id', $tenantId)->findOrFail($data['warehouse_id']);
            }

            $deliveryNumber = $data['delivery_number'] ?? DocumentNumber::next(null, 'delivery_note', 'DN');

            $deliveryNote = SalesDeliveryNote::create([
                'tenant_id' => $tenantId,
                'delivery_number' => $deliveryNumber,
                'sales_order_id' => $order->id,
                'customer_id' => $order->customer_id,
                'warehouse_id' => $data['warehouse_id'] ?? $order->warehouse_id,
                'delivery_date' => $data['delivery_date'] ?? now()->toDateString(),
                'status' => $data['status'] ?? 'packed',
                'shipping_carrier' => $data['shipping_carrier'] ?? null,
                'tracking_number' => $data['tracking_number'] ?? null,
                'total_cartons' => count($data['cartons'] ?? [1]),
                'total_pieces' => (float)($data['total_pieces'] ?? $order->items()->sum('ordered_quantity')),
                'recipient_name' => $data['recipient_name'] ?? $order->customer_name,
                'notes' => $data['notes'] ?? null,
            ]);

            if (!empty($data['cartons']) && is_array($data['cartons'])) {
                foreach ($data['cartons'] as $index => $carton) {
                    SalesCarton::create([
                        'tenant_id' => $tenantId,
                        'sales_delivery_note_id' => $deliveryNote->id,
                        'carton_number' => $carton['carton_number'] ?? 'CTN-' . ($index + 1),
                        'gross_weight_kg' => (float)($carton['gross_weight_kg'] ?? 10.0),
                        'dimensions' => $carton['dimensions'] ?? '60x40x40 cm',
                        'pieces_count' => (int)($carton['pieces_count'] ?? 50),
                        'packing_details' => $carton['packing_details'] ?? null,
                    ]);
                }
            }

            return $deliveryNote->load('cartons');
        });
    }

    /**
     * تسجيل مرتجع مبيعات من العميل مع خيار إعادة الإدخال للمخزن وإصدار إشعار دائن وضبط الحسابات
     */
    public function createSalesReturn(array $data): SalesReturn
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($data, $tenantId) {
            $returnNumber = $data['return_number'] ?? DocumentNumber::next(null, 'sales_return', 'SRT');
            $isRestocked = $data['is_restocked'] ?? true;

            if (empty($data['warehouse_id'])) {
                if (!empty($data['sales_invoice_id'])) {
                    $srcInv = SalesInvoice::with('salesOrder')->where('tenant_id', $tenantId)->find($data['sales_invoice_id']);
                    if ($srcInv) {
                        $data['warehouse_id'] = $srcInv->warehouse_id ?: ($srcInv->salesOrder?->warehouse_id);
                    }
                }
                if (empty($data['warehouse_id']) && !empty($data['sales_order_id'])) {
                    $srcOrd = SalesOrder::where('tenant_id', $tenantId)->find($data['sales_order_id']);
                    if ($srcOrd && $srcOrd->warehouse_id) {
                        $data['warehouse_id'] = $srcOrd->warehouse_id;
                    }
                }
                if (empty($data['warehouse_id'])) {
                    $data['warehouse_id'] = Warehouse::where('tenant_id', $tenantId)->where('type', 'finished_goods')->value('id')
                        ?? Warehouse::where('tenant_id', $tenantId)->value('id');
                }
            }

            Warehouse::where('tenant_id', $tenantId)->findOrFail($data['warehouse_id']);

            if (!empty($data['customer_id'])) {
                Customer::where('tenant_id', $tenantId)->findOrFail($data['customer_id']);
            }

            $invoice = null;
            if (!empty($data['sales_invoice_id'])) {
                $invoice = SalesInvoice::where('tenant_id', $tenantId)
                    ->lockForUpdate()
                    ->findOrFail($data['sales_invoice_id']);

                if (in_array($invoice->status, ['void', 'cancelled'])) {
                    throw new InvalidArgumentException("لا يمكن تسجيل مرتجع لفاتورة ملغاة أو باطلة.");
                }

                if (empty($data['customer_id']) && $invoice->customer_id) {
                    $data['customer_id'] = $invoice->customer_id;
                }

                $invoiceItems = $invoice->items()->get();

                foreach ($data['items'] as $item) {
                    $invLine = $invoiceItems->firstWhere('variant_id', $item['variant_id']);
                    if (!$invLine) {
                        throw new InvalidArgumentException("الصنف المرتجع غير مدرج في فاتورة المبيعات الأصلية.");
                    }

                    $alreadyReturned = (float) SalesReturnItem::where('tenant_id', $tenantId)
                        ->where('variant_id', $item['variant_id'])
                        ->whereHas('salesReturn', function ($q) use ($invoice) {
                            $q->where('sales_invoice_id', $invoice->id);
                        })
                        ->sum('quantity');

                    $maxReturnable = max(0, (float) $invLine->quantity - $alreadyReturned);

                    if ((float) $item['quantity'] > $maxReturnable) {
                        throw new InvalidArgumentException("الكمية المرتجعة ({$item['quantity']}) تتجاوز الكمية المتبقية المسموح بإرجاعها ({$maxReturnable}) للفاتورة.");
                    }
                }
            }

            if (!empty($data['sales_order_id'])) {
                $order = SalesOrder::where('tenant_id', $tenantId)
                    ->lockForUpdate()
                    ->findOrFail($data['sales_order_id']);

                if ($order->status === 'cancelled') {
                    throw new InvalidArgumentException("لا يمكن تسجيل مرتجع لأمر بيع ملغي.");
                }

                foreach ($data['items'] as $item) {
                    $orderItem = $order->items()->where('variant_id', $item['variant_id'])->first();
                    if (!$orderItem) {
                        throw new InvalidArgumentException("الصنف المرتجع غير مدرج في أمر البيع الأصلي.");
                    }

                    $alreadyReturned = (float) SalesReturnItem::where('tenant_id', $tenantId)
                        ->where('variant_id', $item['variant_id'])
                        ->whereHas('salesReturn', function ($q) use ($order) {
                            $q->where('sales_order_id', $order->id);
                        })
                        ->sum('quantity');

                    $maxReturnable = max(0, (float) $orderItem->fulfilled_quantity - $alreadyReturned);

                    if ((float) $item['quantity'] > $maxReturnable) {
                        throw new InvalidArgumentException("الكمية المرتجعة ({$item['quantity']}) تتجاوز الكمية المسلمة فعلياً ({$maxReturnable}) في أمر البيع.");
                    }
                }
            }

            foreach ($data['items'] as $item) {
                ProductVariant::where('tenant_id', $tenantId)->findOrFail($item['variant_id']);
            }

            // حساب الإجمالي بالاعتماد على أسعار الخادم الموثقة بالفاتورة/الأمر الأصلي لمنع التلاعب المالي.
            // المرتجع يعكس أيضاً الضريبة المسجلة على بنود الفاتورة وحصة البند من خصم الفاتورة،
            // وإلا رجع العميل مبلغاً أقل من الذي دفعه وبقيت الضريبة مستحقة بالكامل على بيع مرتجع.
            $netSalesAmount = 0.0;
            $taxAmount = 0.0;
            $discountAmount = 0.0;
            $returnLines = [];

            foreach ($data['items'] as $index => $item) {
                $unitPrice = (float) $item['unit_price'];
                $taxRate = 0.0;

                if ($invoice) {
                    $invLine = $invoiceItems->firstWhere('variant_id', $item['variant_id']);
                    if ($invLine) {
                        $unitPrice = (float) $invLine->unit_price;
                        $taxRate = (float) ($invLine->tax_rate ?? 0);
                    }
                } elseif (!empty($order)) {
                    $orderItem = $order->items()->where('variant_id', $item['variant_id'])->first();
                    if ($orderItem) {
                        $unitPrice = (float) $orderItem->unit_price;
                        $taxRate = (float) ($orderItem->tax_rate ?? 0);
                    }
                }

                $qty = (float) $item['quantity'];
                $lineSubtotal = round($qty * $unitPrice, 4);
                $lineTax = round($lineSubtotal * ($taxRate / 100), 4);

                $lineDiscount = 0.0;
                if ($invoice && (float) $invoice->subtotal > 0 && (float) $invoice->discount_amount > 0) {
                    $lineDiscount = round((float) $invoice->discount_amount * ($lineSubtotal / (float) $invoice->subtotal), 4);
                }

                $netSalesAmount += $lineSubtotal;
                $taxAmount += $lineTax;
                $discountAmount += $lineDiscount;

                $returnLines[$index] = [
                    'quantity' => $qty,
                    'unit_price' => $unitPrice,
                    'tax_rate' => $taxRate,
                    'line_subtotal' => $lineSubtotal,
                    'line_tax' => $lineTax,
                    'line_discount' => $lineDiscount,
                ];
            }

            $netSalesAmount = round($netSalesAmount, 4);
            $taxAmount = round($taxAmount, 4);
            $discountAmount = round($discountAmount, 4);
            // لا يجوز أن يتجاوز الخصم المعكوس صافي قيمة البضاعة المرتجعة
            $discountAmount = min($discountAmount, $netSalesAmount);
            $revenueReversal = round($netSalesAmount - $discountAmount, 4);
            $totalAmount = round($revenueReversal + $taxAmount, 4);

            $salesReturn = SalesReturn::create([
                'tenant_id' => $tenantId,
                'return_number' => $returnNumber,
                'customer_id' => $data['customer_id'] ?? null,
                'sales_order_id' => $data['sales_order_id'] ?? null,
                'sales_invoice_id' => $data['sales_invoice_id'] ?? null,
                'warehouse_id' => $data['warehouse_id'],
                'return_date' => $data['return_date'] ?? now()->toDateString(),
                'total_amount' => $totalAmount,
                'refund_status' => 'credited',
                'status' => $data['status'] ?? 'received',
                'reason' => $data['reason'] ?? 'Customer Return',
                'notes' => $data['notes'] ?? null,
                'is_restocked' => $isRestocked,
            ]);

            foreach ($data['items'] as $index => $item) {
                $line = $returnLines[$index];
                $qty = $line['quantity'];
                $price = $line['unit_price'];
                $lineTotal = round($line['line_subtotal'] - $line['line_discount'], 4);

                $returnItem = SalesReturnItem::create([
                    'tenant_id' => $tenantId,
                    'sales_return_id' => $salesReturn->id,
                    'variant_id' => $item['variant_id'],
                    'inventory_item_id' => $item['inventory_item_id'] ?? null,
                    'quantity' => $qty,
                    'unit_price' => $price,
                    'total_price' => $lineTotal,
                    'condition' => $item['condition'] ?? 'good',
                    'action_taken' => $item['action_taken'] ?? 'restock',
                ]);

                // إعادة الصنف للمخزن عبر دفتر المخازن فقط إذا كانت الحالة سليمة والإجراء restock
                if ($isRestocked && ($item['action_taken'] ?? 'restock') === 'restock' && ($item['condition'] ?? 'good') === 'good') {
                    $invItem = InventoryItem::where('tenant_id', $tenantId)
                        ->where('variant_id', $item['variant_id'])
                        ->where('warehouse_id', $data['warehouse_id'])
                        ->lockForUpdate()
                        ->first();

                    if (!$invItem) {
                        // محاولة إيجاد الصنف في أي مخزن آخر لنفس المتغير لاستنساخ البيانات
                        $existingInvItem = InventoryItem::where('tenant_id', $tenantId)
                            ->where('variant_id', $item['variant_id'])
                            ->first();

                        $variant = ProductVariant::with(['garmentModel', 'size', 'color'])->find($item['variant_id']);
                        $productName = $existingInvItem?->name ?? (
                            $variant
                                ? (($variant->garmentModel?->name ?? 'موديل ملابس') . ' - ' . ($variant->size?->name ?? 'M') . ' / ' . ($variant->color?->name ?? 'أساسي'))
                                : 'منتج تام مسترجع'
                        );

                        $invItem = InventoryItem::create([
                            'tenant_id' => $tenantId,
                            'warehouse_id' => $data['warehouse_id'],
                            'variant_id' => $item['variant_id'],
                            'item_type' => 'finished_goods',
                            'code' => $existingInvItem?->code ?? $variant?->sku ?? ('SKU-' . strtoupper(substr(uniqid(), -6))),
                            'name' => $productName,
                            'barcode' => $existingInvItem?->barcode ?? $variant?->barcode ?? ('BAR-' . rand(100000, 999999)),
                            'unit_of_measure' => $existingInvItem?->unit_of_measure ?? 'piece',
                            'current_balance' => 0,
                            'average_cost' => $existingInvItem?->average_cost ?? (float)($price * 0.7),
                            'last_purchase_cost' => $existingInvItem?->last_purchase_cost ?? (float)($price * 0.7),
                            'safety_stock' => 10,
                            'reorder_point' => 20,
                            'is_customer_owned' => false,
                        ]);
                    }

                    if ($invItem) {
                        $this->inventoryService->recordTransaction([
                            'tenant_id' => $tenantId,
                            'inventory_item_id' => $invItem->id,
                            'warehouse_id' => $data['warehouse_id'],
                            'quantity' => $qty,
                            'direction' => 'IN',
                            'transaction_type' => 'sales_return',
                            'unit_cost' => $invItem->average_cost,
                            'reference_type' => 'sales_returns',
                            'reference_id' => $salesReturn->id,
                            'idempotency_key' => 'SRT-' . $salesReturn->id . '-' . $returnItem->id,
                        ]);
                    }
                }
            }

            // تحديث رصيد الفاتورة المرتبطة وحالتها المحاسبية بدقة دون ادعاء السداد (AUDIT-07B-05)
            if ($invoice) {
                // إجمالي المرتجعات التراكمية على الفاتورة شاملاً هذا المرتجع
                $allReturnsAmount = (float) SalesReturn::where('tenant_id', $tenantId)
                    ->where('sales_invoice_id', $invoice->id)
                    ->sum('total_amount');

                $netInvoiceTotal = max(0, round((float) $invoice->total_amount - $allReturnsAmount, 4));
                $currentPaid = (float) $invoice->paid_amount;

                // رصيد المديونية المتبقي على العميل للبضاعة التي ما زال يحتفظ بها
                $invoice->balance_due = max(0, round($netInvoiceTotal - $currentPaid, 4));

                $allInvItems = $invoice->items()->get();
                $totalOriginalQty = (float) $allInvItems->sum('quantity');

                $totalReturnedQty = (float) SalesReturnItem::where('tenant_id', $tenantId)
                    ->whereHas('salesReturn', function ($q) use ($invoice) {
                        $q->where('sales_invoice_id', $invoice->id);
                    })
                    ->sum('quantity');

                $isFullyReturned = ($totalReturnedQty >= $totalOriginalQty);

                // التمييز الصارم (Scope C): إشعار الدائن Credit Note يثبت استرجاع البضاعة وتخفيض المديونية
                // ولا يغير حالة الفاتورة إلى refunded إلا في حال صرف استرداد نقدي فعلي مسجل بسند صرف
                if ($isFullyReturned) {
                    $invoice->status = 'credited';
                } else {
                    $invoice->status = 'partially_credited';
                }

                $invoice->save();
            }

            // قيد اليومية المتوازن لإثبات إشعار الدائن (إلزامية الحسابات وفشل مغلق Fail-Closed - Finding 1)
            if ($totalAmount > 0) {
                $salesAccount = ChartOfAccount::where('tenant_id', $tenantId)
                    ->where('code', '4010')
                    ->first();

                if (!$salesAccount || !$salesAccount->is_active || $salesAccount->type !== 'revenue') {
                    throw new InvalidArgumentException("الحساب المحاسبي المطلوب لإيراد المبيعات (4010) غير متوفر في شجرة الحسابات أو غير نشط أو تصنيفه غير صحيح.");
                }

                $arAccount = ChartOfAccount::where('tenant_id', $tenantId)
                    ->where('code', '1110')
                    ->first();

                if (!$arAccount || !$arAccount->is_active || $arAccount->type !== 'asset') {
                    throw new InvalidArgumentException("الحساب المحاسبي المطلوب للعملاء والمدينين (1110) غير متوفر في شجرة الحسابات أو غير نشط أو تصنيفه غير صحيح.");
                }

                $accountingService = app(AccountingService::class);
                $returnLinesJournal = [
                    ['account_id' => $salesAccount->id, 'debit' => $revenueReversal, 'credit' => 0],
                ];

                // عكس ضريبة القيمة المضافة المحملة على البند المرتجع
                if ($taxAmount > 0) {
                    $taxAccount = $accountingService->getMappedAccount($tenantId, 'sales_tax_payable');
                    $returnLinesJournal[] = ['account_id' => $taxAccount->id, 'debit' => $taxAmount, 'credit' => 0];
                }

                $returnLinesJournal[] = ['account_id' => $arAccount->id, 'debit' => 0, 'credit' => $totalAmount];

                $accountingService->createJournalEntry([
                    'entry_number' => 'JE-SRT-' . $salesReturn->return_number,
                    'entry_date' => $salesReturn->return_date ? $salesReturn->return_date->toDateString() : now()->toDateString(),
                    'description' => 'إثبات مرتجع مبيعات وإشعار دائن للفاتورة ' . ($invoice->invoice_number ?? $salesReturn->return_number),
                    'reference_type' => 'sales_returns',
                    'reference_id' => $salesReturn->id,
                    'lines' => $returnLinesJournal,
                ]);
            }

            // صرف استرداد نقدي فوري مع المرتجع إذا طُلب صراحة وكانت الفاتورة مسددة (Scope C & D)
            if (!empty($data['refund_payment']) && $invoice) {
                $this->executeRefundTransaction($salesReturn, $invoice, $data);
            }

            // تسجيل العملية في سجل الرقابة والتدقيق
            try {
                AuditLog::create([
                    'tenant_id' => $tenantId,
                    'user_id' => auth()->id(),
                    'action' => 'sales_return_created',
                    'auditable_type' => 'sales_returns',
                    'auditable_id' => $salesReturn->id,
                    'new_values' => [
                        'return_number' => $salesReturn->return_number,
                        'total_amount' => $totalAmount,
                        'refund_status' => $salesReturn->fresh()->refund_status,
                        'sales_invoice_id' => $data['sales_invoice_id'] ?? null,
                    ],
                    'ip_address' => request()?->ip(),
                ]);
            } catch (\Throwable) {
                // تجاهل في حالة عدم توفر سياق الطلب
            }

            // إنشاء إشعار دائن رسمي مرتبط بالمرتجع (Credit Note)
            CreditNote::create([
                'tenant_id' => $tenantId,
                'credit_note_number' => 'CN-' . (str_starts_with($salesReturn->return_number, 'SRT-') ? substr($salesReturn->return_number, 4) : $salesReturn->return_number),
                'customer_id' => $salesReturn->customer_id,
                'sales_invoice_id' => $salesReturn->sales_invoice_id,
                'sales_return_id' => $salesReturn->id,
                'subtotal' => $revenueReversal,
                'tax_amount' => $taxAmount,
                'total_amount' => $totalAmount,
                'status' => 'issued',
                'credit_note_date' => $salesReturn->return_date ? $salesReturn->return_date->toDateString() : now()->toDateString(),
                'notes' => 'إشعار دائن صادر لمرتجع مبيعات رقم ' . $salesReturn->return_number,
            ]);

            return $salesReturn->load(['items.variant.garmentModel', 'customer', 'warehouse', 'salesInvoice']);
        });
    }

    /**
     * تنفيذ الصرف النقدي لمرتجع مبيعات (سند صرف، تحديث رصيد الخزينة، وقيد محاسبي متوازن)
     */
    public function executeRefundTransaction(SalesReturn $salesReturn, SalesInvoice $invoice, array $data = []): array
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($salesReturn, $invoice, $data, $tenantId) {
            $idempotencyKey = $data['idempotency_key'] ?? request()?->header('X-Idempotency-Key');

            $returnAmount = (float) $salesReturn->total_amount;

            // حساب المبالغ المستردة سابقاً لهذا المرتجع تحديداً عبر العلاقة الهيكلية المباشرة (Finding 3 & Scope C)
            $priorRefunded = (float) PaymentVoucher::where('tenant_id', $tenantId)
                ->where('voucher_type', 'payment')
                ->where(function ($q) use ($salesReturn) {
                    $q->where('sales_return_id', $salesReturn->id)
                      ->orWhere('notes', 'like', "%[SRT:{$salesReturn->id}]%");
                })
                ->sum('amount');

            $remainingReturnRefundable = round($returnAmount - $priorRefunded, 4);

            $paymentMethod = $data['payment_method'] ?? $data['refund_payment_method'] ?? 'cash';

            // التحقق الصارم من حساب النقدية / البنك والتصنيف المحاسبي والنشاط وتوافق طريقة الدفع (Finding 2 & Scope B)
            $accountId = $data['account_id'] ?? $data['refund_account_id'] ?? null;
            if ($accountId) {
                $cashAccount = ChartOfAccount::where('tenant_id', $tenantId)
                    ->where('id', $accountId)
                    ->lockForUpdate()
                    ->first();

                if (!$cashAccount) {
                    throw new InvalidArgumentException("حساب الصرف المحدد غير موجود أو غير تابع للمستأجر الحالي.");
                }

                if (
                    !$cashAccount->is_active
                    || !$cashAccount->is_postable
                    || !$cashAccount->is_cash_bank
                    || $cashAccount->type !== 'asset'
                    || $cashAccount->category !== 'current_asset'
                ) {
                    throw new InvalidArgumentException("حساب الصرف المحدد ليس حساب خزينة/بنك فرعي نشطاً وقابلاً للترحيل (يجب أن يكون أصل متداول).");
                }
            } else {
                $mappingKey = in_array($paymentMethod, ['bank_transfer', 'card'], true) ? 'default_bank' : 'default_cash';
                $cashAccount = app(\App\Services\AccountingService::class)->getMappedAccount($tenantId, $mappingKey);

                if (
                    !$cashAccount->is_active
                    || !$cashAccount->is_postable
                    || !$cashAccount->is_cash_bank
                    || $cashAccount->type !== 'asset'
                    || $cashAccount->category !== 'current_asset'
                ) {
                    throw new InvalidArgumentException("حساب النقدية/البنك غير مضبوط كحساب فرعي نشط وقابل للترحيل لصرف الاسترداد.");
                }
            }

            // Resolve the tenant's configured, postable receivables control account.
            $arAccount = app(\App\Services\AccountingService::class)->getMappedAccount($tenantId, 'ar_control');

            if (!$arAccount->is_active || !$arAccount->is_postable || $arAccount->type !== 'asset') {
                throw new InvalidArgumentException("حساب العملاء والمدينين غير متوفر أو غير قابل للترحيل لإثبات قيد الاسترداد.");
            }

            // حساب المبالغ التراكمية للفاتورة لمنع استرداد يتجاوز الرصيد المسدد الفعلي (AUDIT-07B-05)
            $totalInvoiceReturns = (float) SalesReturn::where('tenant_id', $tenantId)
                ->where('sales_invoice_id', $invoice->id)
                ->sum('total_amount');
            $netInvoiceTotal = max(0, round((float) $invoice->total_amount - $totalInvoiceReturns, 4));
            $currentPaid = (float) $invoice->paid_amount;
            $excessCashPaid = max(0, round($currentPaid - $netInvoiceTotal, 4));

            $maxRefundable = round(min($remainingReturnRefundable, $excessCashPaid), 4);
            $refundAmount = isset($data['amount']) ? round((float) $data['amount'], 4) : $maxRefundable;

            // بصمة الحمولة المالية المعيارية Normalized Payload Fingerprint (AUDIT-07B-06)
            $normalizedPayload = [
                'sales_return_id' => (string) $salesReturn->id,
                'amount' => number_format((float) $refundAmount, 4, '.', ''),
                'payment_method' => strtolower(trim((string) $paymentMethod)),
                'account_id' => (string) $cashAccount->id,
            ];
            $payloadHash = hash('sha256', json_encode($normalizedPayload));

            // التحقق من مفتاح منع التكرار (Durable Idempotency & Conflict Detection) (Finding 3 & AUDIT-07B-06)
            if (!empty($idempotencyKey)) {
                $existingVoucher = PaymentVoucher::where('tenant_id', $tenantId)
                    ->where('voucher_type', 'payment')
                    ->where(function ($q) use ($idempotencyKey) {
                        $q->where('idempotency_key', $idempotencyKey)
                          ->orWhere('notes', 'like', "%[IDEM:{$idempotencyKey}]%");
                    })
                    ->first();

                if ($existingVoucher) {
                    $isMatch = false;
                    if (!empty($existingVoucher->payload_hash)) {
                        $isMatch = hash_equals($existingVoucher->payload_hash, $payloadHash);
                    } else {
                        $isSameReturn = ((string)$existingVoucher->sales_return_id === (string)$salesReturn->id);
                        $isSameAmount = (bccomp(number_format((float)$existingVoucher->amount, 4, '.', ''), number_format((float)$refundAmount, 4, '.', ''), 4) === 0);
                        $isSameMethod = (strtolower(trim((string)$existingVoucher->payment_method)) === strtolower(trim((string)$paymentMethod)));
                        $isSameAccount = empty($existingVoucher->account_id) || ((string)$existingVoucher->account_id === (string)$cashAccount->id);
                        $isMatch = $isSameReturn && $isSameAmount && $isSameMethod && $isSameAccount;
                    }

                    if (!$isMatch) {
                        throw new \Symfony\Component\HttpKernel\Exception\ConflictHttpException(
                            "مفتاح منع التكرار (Idempotency Key) مستخدم مسبقاً لعملية صرف مالية ببيانات مختلفة. لا يمكن تنفيذ طلب مالي مختلف بنفس المفتاح."
                        );
                    }

                    return [
                        'payment_voucher' => $existingVoucher,
                        'sales_return' => $salesReturn->fresh(),
                        'invoice' => $invoice->fresh(),
                        'is_replay' => true,
                    ];
                }
            }

            // إذا لم يكن الطلب Replay متطابق، نتحقق من صحة وجواز عملية الصرف الجديدة
            if ($remainingReturnRefundable <= 0) {
                throw new InvalidArgumentException("تم استرداد هذا المرتجع بالكامل مسبقاً (المسترد: {$priorRefunded} من أصل {$returnAmount}).");
            }

            if ($currentPaid <= 0) {
                throw new InvalidArgumentException("لا يمكن صرف استرداد نقدي لفاتورة لم يتم سداد أي مبالغ نقدية منها، أو تم استردادها بالكامل.");
            }

            if ($maxRefundable <= 0) {
                throw new InvalidArgumentException("لا يمكن صرف استرداد نقدي: تم استخدام قيمة المرتجع لتسوية مديونية الفاتورة المتبقية، ولا يوجد رصيد نقدي مسدد بالزيادة متاح للاسترداد (المسدد: {$currentPaid}، صافي قيمة البضاعة: {$netInvoiceTotal}).");
            }

            if ($refundAmount <= 0 || $refundAmount > $maxRefundable) {
                throw new InvalidArgumentException("قيمة الاسترداد النقدي ({$refundAmount}) غير صالحة أو تتجاوز الحد الأقصى المتاح للاسترداد بعد خصم المديونية ({$maxRefundable}).");
            }

            // تحديد رقم السند والقيد بشكل محدد وترتيبي معتمداً على القيود الفريدة لمنع التكرار بالتزامن (Finding 3 & Scope C)
            $existingPayoutCount = PaymentVoucher::where('tenant_id', $tenantId)
                ->where('voucher_type', 'payment')
                ->where(function ($q) use ($salesReturn) {
                    $q->where('sales_return_id', $salesReturn->id)
                      ->orWhere('notes', 'like', "%[SRT:{$salesReturn->id}]%");
                })
                ->count();
            $payoutIndex = $existingPayoutCount + 1;

            $voucherNumber = 'PV-REF-' . $salesReturn->return_number . '-' . $payoutIndex;
            $entryNumber = 'JE-REF-' . $salesReturn->return_number . '-' . $payoutIndex;

            $structuredNotes = "[SRT:{$salesReturn->id}][INV:{$invoice->id}]"
                . (!empty($idempotencyKey) ? "[IDEM:{$idempotencyKey}]" : "")
                . ' ' . ($data['notes'] ?? ('صرف استرداد نقدي لمرتجع المبيعات ' . $salesReturn->return_number));

            // إنشاء سند الصرف برابط هيكلي مباشر ومفتاح تفرد وبصمة الحمولة (Finding 3 & AUDIT-07B-06)
            try {
                $paymentVoucher = PaymentVoucher::create([
                    'tenant_id' => $tenantId,
                    'voucher_number' => $voucherNumber,
                    'voucher_type' => 'payment',
                    'party_type' => 'customer',
                    'party_id' => $invoice->customer_id ?? $salesReturn->customer_id,
                    'sales_return_id' => $salesReturn->id,
                    'party_name' => $invoice->customer_name ?? 'العميل',
                    'payment_method' => $paymentMethod,
                    'account_id' => $cashAccount->id,
                    'amount' => $refundAmount,
                    'voucher_date' => now()->toDateString(),
                    'notes' => trim($structuredNotes),
                    'idempotency_key' => $idempotencyKey,
                    'payload_hash' => $payloadHash,
                ]);
            } catch (\Illuminate\Database\QueryException $e) {
                if (!empty($idempotencyKey) && $this->isUniqueConstraintViolation($e)) {
                    $concurrentVoucher = PaymentVoucher::where('tenant_id', $tenantId)
                        ->where('voucher_type', 'payment')
                        ->where('idempotency_key', $idempotencyKey)
                        ->first();

                    if ($concurrentVoucher) {
                        $isMatch = (!empty($concurrentVoucher->payload_hash) && hash_equals($concurrentVoucher->payload_hash, $payloadHash))
                            || ($concurrentVoucher->sales_return_id === $salesReturn->id && bccomp(number_format((float)$concurrentVoucher->amount, 4, '.', ''), number_format((float)$refundAmount, 4, '.', ''), 4) === 0);

                        if (!$isMatch) {
                            throw new \Symfony\Component\HttpKernel\Exception\ConflictHttpException(
                                "مفتاح منع التكرار (Idempotency Key) مستخدم مسبقاً لعملية صرف مالية ببيانات مختلفة."
                            );
                        }

                        return [
                            'payment_voucher' => $concurrentVoucher,
                            'sales_return' => $salesReturn->fresh(),
                            'invoice' => $invoice->fresh(),
                            'is_replay' => true,
                        ];
                    }
                }
                throw $e;
            }

            // قيد اليومية المحاسبي المتوازن الإلزامي (مدين 1110 / دائن 1010 أو حساب الصرف) (Finding 2)
            $accountingService = app(AccountingService::class);
            $accountingService->createJournalEntry([
                'entry_number' => $entryNumber,
                'entry_date' => now()->toDateString(),
                'description' => 'إثبات صرف استرداد نقدي للمرتجع ' . $salesReturn->return_number . ' وسند الصرف ' . $voucherNumber,
                'reference_type' => 'sales_returns_refund',
                'reference_id' => $salesReturn->id,
                'lines' => [
                    ['account_id' => $arAccount->id, 'debit' => $refundAmount, 'credit' => 0],
                    ['account_id' => $cashAccount->id, 'debit' => 0, 'credit' => $refundAmount],
                ],
            ]);

            // تحديث حالة استرداد المرتجع بناءً على إجمالي ما تم صرفه وما تم تسويته بالمديونية (Finding 3 & 4 & AUDIT-07B-05)
            $newTotalRefunded = round($priorRefunded + $refundAmount, 4);
            $remainingExcessAfterThis = round($excessCashPaid - $refundAmount, 4);
            $isReturnFullySettled = ($newTotalRefunded >= $returnAmount) || ($remainingExcessAfterThis <= 0);
            $salesReturn->refund_status = $isReturnFullySettled ? 'refunded' : 'partially_refunded';
            $salesReturn->save();

            // تحديث المبلغ المسدد بالفاتورة ورصيد المديونية وحالتها بدقة تامة (AUDIT-07B-05)
            $invoice->paid_amount = max(0, round((float)$invoice->paid_amount - $refundAmount, 4));
            $invoice->balance_due = max(0, round($netInvoiceTotal - $invoice->paid_amount, 4));

            $allInvItems = $invoice->items()->get();
            $totalOriginalQty = (float) $allInvItems->sum('quantity');
            $totalReturnedQty = (float) SalesReturnItem::where('tenant_id', $tenantId)
                ->whereHas('salesReturn', function ($q) use ($invoice) {
                    $q->where('sales_invoice_id', $invoice->id);
                })
                ->sum('quantity');

            $isFullyReturned = ($totalReturnedQty >= $totalOriginalQty);

            if ($isFullyReturned && $invoice->paid_amount <= 0) {
                $invoice->status = 'refunded';
            } else {
                $invoice->status = 'partially_refunded';
            }

            $invoice->save();

            // تسجيل التدقيق الرقابي
            try {
                AuditLog::create([
                    'tenant_id' => $tenantId,
                    'user_id' => auth()->id(),
                    'action' => 'sales_return_refunded',
                    'auditable_type' => 'sales_returns',
                    'auditable_id' => $salesReturn->id,
                    'new_values' => [
                        'return_number' => $salesReturn->return_number,
                        'refund_amount' => $refundAmount,
                        'total_refunded_to_date' => $newTotalRefunded,
                        'payment_voucher_id' => $paymentVoucher->id,
                        'payment_voucher_number' => $voucherNumber,
                        'refund_status' => $salesReturn->refund_status,
                        'invoice_status' => $invoice->status,
                        'invoice_paid_amount' => $invoice->paid_amount,
                    ],
                    'ip_address' => request()?->ip(),
                ]);
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('Refund audit log failed', ['sales_return_id' => $salesReturn->id, 'error' => $e->getMessage()]);
            }

            return [
                'payment_voucher' => $paymentVoucher,
                'sales_return' => $salesReturn,
                'invoice' => $invoice,
            ];
        });
    }

    /**
     * معالجة صرف استرداد نقدي لمرتجع مبيعات محدد
     */
    public function processSalesReturnRefund(string $returnId, array $data): array
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($returnId, $data, $tenantId) {
            $salesReturn = SalesReturn::where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($returnId);

            if (!$salesReturn->sales_invoice_id) {
                throw new InvalidArgumentException("لا يمكن صرف استرداد نقدي لمرتجع غير مرتبط بفاتورة مبيعات.");
            }

            $invoice = SalesInvoice::where('tenant_id', $tenantId)
                ->lockForUpdate()
                ->findOrFail($salesReturn->sales_invoice_id);

            return $this->executeRefundTransaction($salesReturn, $invoice, $data);
        });
    }

    /**
     * التحقق من مخالفة قيد التفرد عبر محركات قواعد البيانات المختلفة (MySQL, PostgreSQL, SQLite)
     */
    protected function isUniqueConstraintViolation(\Illuminate\Database\QueryException $e): bool
    {
        $sqlState = $e->errorInfo[0] ?? null;
        $errorCode = $e->errorInfo[1] ?? null;
        $message = strtolower($e->getMessage());

        return $sqlState === '23000'
            || $sqlState === '23505'
            || $errorCode === 1062
            || $errorCode === 19
            || str_contains($message, 'unique')
            || str_contains($message, 'duplicate');
    }

    /**
     * قائمة أذون التسليم والشحن
     */
    public function getDeliveryNotes()
    {
        $tenantId = app('current_tenant_id');

        return SalesDeliveryNote::where('tenant_id', $tenantId)
            ->with([
                'customer',
                'salesOrder.items.variant.garmentModel',
                'salesOrder.items.variant.size',
                'salesOrder.items.variant.color',
                'warehouse',
                'cartons',
                'items.salesOrderItem.variant.garmentModel',
                'items.salesOrderItem.variant.size',
                'items.salesOrderItem.variant.color',
            ])
            ->latest()
            ->paginate(20);
    }

    /**
     * قائمة مرتجعات المبيعات
     */
    public function getSalesReturns()
    {
        $tenantId = app('current_tenant_id');

        return SalesReturn::where('tenant_id', $tenantId)
            ->with([
                'customer',
                'salesOrder',
                'salesInvoice',
                'warehouse',
                'items.variant.garmentModel',
                'items.variant.size',
                'items.variant.color',
            ])
            ->latest()
            ->paginate(20);
    }

    /**
     * تحويل عرض سعر معتمد إلى أمر بيع رسمي دون تكرار
     */
    public function convertQuotationToOrder(string $quotationId, ?string $warehouseId = null): SalesOrder
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($quotationId, $tenantId, $warehouseId) {
            $quotation = Quotation::where('tenant_id', $tenantId)
                ->where('id', $quotationId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($quotation->status === 'converted' || $quotation->converted_sales_order_id) {
                throw new InvalidArgumentException("عرض السعر محول مسبقاً إلى أمر بيع رقم " . ($quotation->convertedSalesOrder?->order_number ?? ''));
            }

            if (in_array($quotation->status, ['rejected', 'expired'])) {
                throw new InvalidArgumentException("لا يمكن تحويل عرض سعر بحالة ({$quotation->status}) إلى أمر بيع بدون تفويض خاص");
            }

            $items = [];
            foreach ($quotation->items as $qItem) {
                $variantId = $qItem->variant_id;
                if (!$variantId) {
                    $variant = ProductVariant::where('tenant_id', $tenantId)->first();
                    if (!$variant) {
                        $model = GarmentModel::where('tenant_id', $tenantId)->first();
                        if (!$model) {
                            $model = GarmentModel::create([
                                'tenant_id' => $tenantId,
                                'name' => $qItem->description ?: 'موديل ملابس معتمد',
                                'code' => 'MOD-' . rand(1000, 9999),
                                'category' => 'casual',
                                'is_active' => true,
                            ]);
                        }
                        $variant = ProductVariant::create([
                            'tenant_id' => $tenantId,
                            'garment_model_id' => $model->id,
                            'sku' => 'SKU-' . strtoupper(substr(uniqid(), -6)),
                            'barcode' => 'BAR-' . rand(100000, 999999),
                            'wholesale_price' => $qItem->unit_price,
                            'retail_price' => $qItem->unit_price * 1.25,
                        ]);
                    }
                    $variantId = $variant->id;
                    $qItem->variant_id = $variantId;
                    $qItem->save();
                }

                $items[] = [
                    'variant_id' => $variantId,
                    'ordered_quantity' => $qItem->quantity,
                    'unit_price' => $qItem->unit_price,
                    'tax_rate' => $qItem->tax_rate,
                ];
            }

            $orderData = [
                'customer_id' => $quotation->customer_id,
                'customer_name' => $quotation->customer_name,
                'quotation_id' => $quotation->id,
                'subtotal' => $quotation->subtotal,
                'tax_amount' => $quotation->tax_amount,
                'discount_amount' => $quotation->discount_amount,
                'total_amount' => $quotation->total_amount,
                'items' => $items,
                'notes' => 'تم إنشاء أمر البيع تحويلاً من عرض السعر ' . $quotation->quotation_number,
            ];

            $order = $this->createSalesOrder($orderData);

            $quotation->status = 'converted';
            $quotation->converted_sales_order_id = $order->id;
            $quotation->converted_at = now();
            $quotation->save();

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'quotation_converted',
                'auditable_type' => 'quotations',
                'auditable_id' => $quotation->id,
                'new_values' => ['converted_sales_order_id' => $order->id],
            ]);

            return $order;
        });
    }

    /**
     * إلغاء أمر البيع وفك حجز المخزون غير المنفذ
     */
    public function cancelSalesOrder(string $orderId, string $reason): SalesOrder
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($orderId, $reason, $tenantId) {
            $order = SalesOrder::where('tenant_id', $tenantId)
                ->where('id', $orderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status === 'fulfilled') {
                throw new InvalidArgumentException("لا يمكن إلغاء أمر بيع مكتمل وتم تسليمه بالكامل");
            }

            if ($order->status === 'cancelled') {
                throw new InvalidArgumentException("أمر البيع ملغي مسبقاً");
            }

            // Release the reservation on the inventory row in the same transaction.
            foreach ($order->items as $item) {
                $reservedToRelease = (float) $item->reserved_quantity;
                if ($reservedToRelease > 0 && $item->inventory_item_id) {
                    $inventoryItem = InventoryItem::where('tenant_id', $tenantId)
                        ->where('id', $item->inventory_item_id)
                        ->lockForUpdate()
                        ->first();

                    if (!$inventoryItem) {
                        throw new InvalidArgumentException("تعذر العثور على سجل المخزون لفك حجز الصنف [{$item->variant_id}].");
                    }

                    $inventoryReserved = (float) ($inventoryItem->reserved_balance ?? 0);
                    if ($inventoryReserved < $reservedToRelease) {
                        throw new InvalidArgumentException(
                            "رصيد الحجز غير متطابق للصنف [{$inventoryItem->name}]. المحجوز في المخزن: [{$inventoryReserved}]، المطلوب فكّه: [{$reservedToRelease}]."
                        );
                    }

                    $inventoryItem->reserved_balance = $inventoryReserved - $reservedToRelease;
                    $inventoryItem->save();
                }

                $item->reserved_quantity = 0;
                $item->save();
            }

            $order->status = 'cancelled';
            $order->cancelled_at = now();
            $order->cancellation_reason = $reason;
            $order->save();

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'sales_order_cancelled',
                'auditable_type' => 'sales_orders',
                'auditable_id' => $order->id,
                'new_values' => ['reason' => $reason],
            ]);

            return $order->fresh(['items']);
        });
    }

    /**
     * إلغاء فاتورة مبيعات غير مسددة مع حفظ سجل التدقيق
     */
    public function cancelSalesInvoice(string $invoiceId, string $reason): SalesInvoice
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($invoiceId, $reason, $tenantId) {
            $invoice = SalesInvoice::where('tenant_id', $tenantId)
                ->where('id', $invoiceId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($invoice->status === 'cancelled') {
                throw new InvalidArgumentException("الفاتورة ملغاة مسبقاً");
            }

            if ((float) $invoice->paid_amount > 0) {
                throw new InvalidArgumentException("لا يمكن إلغاء فاتورة مسددة كلياً أو جزئياً. يجب استخدام مرتجع مبيعات وإشعار دائن لحماية الأمانة المالية.");
            }

            $invoice->status = 'cancelled';
            $invoice->cancelled_at = now();
            $invoice->cancellation_reason = $reason;
            $invoice->save();

            // Reverse the ledger entry created when the invoice was posted (if any).
            $postedEntry = \App\Models\JournalEntry::where('tenant_id', $tenantId)
                ->where('reference_type', 'sales_invoice')
                ->where(function ($q) use ($invoice) {
                    $q->where('reference_key', (string) $invoice->id)->orWhere('reference_id', $invoice->id);
                })
                ->where('status', 'posted')
                ->whereNull('reversed_entry_id')
                ->first();
            if ($postedEntry) {
                app(AccountingService::class)->reverseJournalEntry(
                    $postedEntry->id,
                    "إلغاء فاتورة مبيعات {$invoice->invoice_number}: {$reason}",
                    auth()->id() ? (string) auth()->id() : null
                );
            }

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'sales_invoice_cancelled',
                'auditable_type' => 'sales_invoices',
                'auditable_id' => $invoice->id,
                'new_values' => ['reason' => $reason],
            ]);

            return $invoice;
        });
    }

    /**
     * تسليم أمر البيع وصرف البضاعة التامة مع دعم التسليم الجزئي
     */
    public function deliverOrder(string $salesOrderId, array $data): SalesDeliveryNote
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($salesOrderId, $data, $tenantId) {
            $order = SalesOrder::where('tenant_id', $tenantId)
                ->where('id', $salesOrderId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($order->status === 'fulfilled' || $order->status === 'cancelled') {
                throw new InvalidArgumentException("لا يمكن إصدار تسليم لأمر بيع بحالة {$order->status}");
            }

            $warehouseId = $data['warehouse_id'] ?? $order->warehouse_id;
            if (!$warehouseId) {
                throw new InvalidArgumentException("يجب تحديد مستودع البضاعة التامة قبل إصدار إذن التسليم.");
            }

            Warehouse::where('tenant_id', $tenantId)
                ->where('id', $warehouseId)
                ->where('is_active', true)
                ->firstOrFail();

            $deliveryNumber = $data['delivery_number'] ?? (DocumentNumber::next(null, 'delivery_note', 'DN'));

            $deliveryNote = SalesDeliveryNote::create([
                'tenant_id' => $tenantId,
                'delivery_number' => $deliveryNumber,
                'sales_order_id' => $order->id,
                'customer_id' => $order->customer_id,
                'warehouse_id' => $warehouseId,
                'delivery_date' => $data['delivery_date'] ?? now()->toDateString(),
                'status' => 'dispatched',
                'shipping_carrier' => $data['shipping_carrier'] ?? null,
                'tracking_number' => $data['tracking_number'] ?? null,
                'total_cartons' => count($data['cartons'] ?? [1]),
                'total_pieces' => 0,
                'recipient_name' => $data['recipient_name'] ?? $order->customer_name,
                'notes' => $data['notes'] ?? null,
            ]);

            $totalPieces = 0;
            $itemsData = $data['items'] ?? [];

            // إذا لم يتم تحديد بنود للتسليم الجزئي، يتم تسليم كامل الكمية المتبقية
            if (empty($itemsData)) {
                foreach ($order->items as $orderItem) {
                    $remaining = $orderItem->ordered_quantity - $orderItem->fulfilled_quantity;
                    if ($remaining > 0) {
                        $itemsData[] = [
                            'sales_order_item_id' => $orderItem->id,
                            'variant_id' => $orderItem->variant_id,
                            'quantity' => $remaining,
                        ];
                    }
                }
            }

            foreach ($itemsData as $line) {
                $orderItem = $order->items()->where('id', $line['sales_order_item_id'])->first();
                if (!$orderItem) {
                    $orderItem = $order->items()->where('variant_id', $line['variant_id'])->first();
                }

                if (!$orderItem) {
                    throw new InvalidArgumentException("بند التسليم غير مدرج في أمر البيع الأصلي");
                }

                $qtyToDeliver = (float) $line['quantity'];
                $maxDeliverable = (float) $orderItem->ordered_quantity - (float) $orderItem->fulfilled_quantity;

                if ($qtyToDeliver > $maxDeliverable + 0.0001) {
                    throw new InvalidArgumentException("الكمية المسلمة ({$qtyToDeliver}) تتجاوز الكمية المتبقية في أمر البيع ({$maxDeliverable})");
                }

                // العثور على الصنف المخزني في المستودع
                $invItem = InventoryItem::where('tenant_id', $tenantId)
                    ->where('variant_id', $orderItem->variant_id)
                    ->where('warehouse_id', $warehouseId)
                    ->where('is_customer_owned', false)
                    ->lockForUpdate()
                    ->first();

                if (!$invItem) {
                    throw new InvalidArgumentException("لا يوجد سجل مخزني للصنف المطلوب تسليمه [{$orderItem->variant_id}].");
                }

                $onHand = (float) $invItem->current_balance;
                $totalReserved = (float) ($invItem->reserved_balance ?? 0);
                $lineReserved = (float) ($orderItem->reserved_quantity ?? 0);
                $availableForThisOrder = max(0, $onHand - max(0, $totalReserved - $lineReserved));
                if ($availableForThisOrder < $qtyToDeliver) {
                    throw new InvalidArgumentException(
                        "المخزون المتاح غير كافٍ لتسليم الصنف [{$invItem->name}]. المتاح بعد حماية حجوزات الطلبات الأخرى: [{$availableForThisOrder}]، المطلوب: [{$qtyToDeliver}]."
                    );
                }

                // Atomically reserve any unreserved part of this delivery before consuming it.
                $reservationToAdd = max(0, $qtyToDeliver - $lineReserved);
                if ($reservationToAdd > 0) {
                    $totalReserved += $reservationToAdd;
                    $lineReserved += $reservationToAdd;
                    $invItem->reserved_balance = $totalReserved;
                    $invItem->save();

                    $orderItem->reserved_quantity = $lineReserved;
                    $orderItem->save();
                }

                $unitCost = (float)($invItem->average_cost ?? 0);
                $totalCogs = round(($totalCogs ?? 0) + ($qtyToDeliver * $unitCost), 4);

                $this->inventoryService->recordTransaction([
                    'tenant_id' => $tenantId,
                    'inventory_item_id' => $invItem->id,
                    'warehouse_id' => $warehouseId,
                    'quantity' => $qtyToDeliver,
                    'direction' => 'OUT',
                    'transaction_type' => 'sales_delivery',
                    'unit_cost' => $invItem->average_cost,
                    'reference_type' => 'sales_delivery_notes',
                    'reference_id' => $deliveryNote->id,
                    'idempotency_key' => 'DN-' . $deliveryNote->id . '-' . $orderItem->id,
                    'consume_reserved' => true,
                ]);

                $reservationToRelease = min($qtyToDeliver, $lineReserved);
                if ($reservationToRelease > 0) {
                    if ($totalReserved < $reservationToRelease) {
                        throw new InvalidArgumentException(
                            "رصيد الحجز غير متطابق للصنف [{$invItem->name}]. المحجوز: [{$totalReserved}]، المطلوب فكّه: [{$reservationToRelease}]."
                        );
                    }

                    $invItem->reserved_balance = $totalReserved - $reservationToRelease;
                    $invItem->save();
                    $orderItem->reserved_quantity = $lineReserved - $reservationToRelease;
                }

                SalesDeliveryItem::create([
                    'tenant_id' => $tenantId,
                    'sales_delivery_note_id' => $deliveryNote->id,
                    'sales_order_item_id' => $orderItem->id,
                    'variant_id' => $orderItem->variant_id,
                    'inventory_item_id' => $invItem?->id,
                    'quantity' => $qtyToDeliver,
                ]);

                $orderItem->fulfilled_quantity += $qtyToDeliver;
                $orderItem->save();

                $totalPieces += $qtyToDeliver;
            }

            $deliveryNote->total_pieces = $totalPieces;
            $deliveryNote->save();

            // إثبات قيد تكلفة البضاعة المباعة COGS محاسبياً.
            // فشل الترحيل يوقف التسليم بالكامل: خروج مخزون بلا قيد تكلفة يفسد قائمة الدخل.
            if (!empty($totalCogs) && $totalCogs > 0) {
                app(\App\Services\AccountingService::class)->postSalesDeliveryCOGS($tenantId, $deliveryNote, $totalCogs);
            }

            // فحص حالة إكمال أمر البيع
            $freshOrder = $order->fresh(['items']);
            $allFulfilled = true;
            foreach ($freshOrder->items as $it) {
                if ($it->fulfilled_quantity < $it->ordered_quantity - 0.0001) {
                    $allFulfilled = false;
                    break;
                }
            }

            $order->status = $allFulfilled ? 'fulfilled' : 'partially_fulfilled';
            $order->save();

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'sales_order_delivered',
                'auditable_type' => 'sales_orders',
                'auditable_id' => $order->id,
                'new_values' => ['delivery_note_id' => $deliveryNote->id, 'delivered_pieces' => $totalPieces],
            ]);

            return $deliveryNote->load(['items.variant', 'customer', 'warehouse', 'salesOrder']);
        });
    }

    /**
     * إلغاء إذن التسليم واسترجاع الكميات لدفتر المخزون
     */
    public function cancelDeliveryNote(string $deliveryId, string $reason): SalesDeliveryNote
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($deliveryId, $reason, $tenantId) {
            $deliveryNote = SalesDeliveryNote::where('tenant_id', $tenantId)
                ->where('id', $deliveryId)
                ->lockForUpdate()
                ->firstOrFail();

            if ($deliveryNote->status === 'cancelled') {
                throw new InvalidArgumentException("إذن التسليم ملغي مسبقاً");
            }

            // عكس الحركات المخزنية وإرجاع الكميات
            $totalReversalCogs = 0;
            foreach ($deliveryNote->items as $dItem) {
                if ($dItem->inventory_item_id) {
                    $invItem = InventoryItem::where('tenant_id', $tenantId)
                        ->where('id', $dItem->inventory_item_id)
                        ->lockForUpdate()
                        ->first();

                    if ($invItem) {
                        $unitCost = (float) $invItem->average_cost;
                        $totalReversalCogs = round($totalReversalCogs + ($dItem->quantity * $unitCost), 4);

                        $this->inventoryService->recordTransaction([
                            'tenant_id' => $tenantId,
                            'inventory_item_id' => $invItem->id,
                            'warehouse_id' => $deliveryNote->warehouse_id,
                            'quantity' => $dItem->quantity,
                            'direction' => 'IN',
                            'transaction_type' => 'sales_delivery_reversal',
                            'unit_cost' => $invItem->average_cost,
                            'reference_type' => 'sales_delivery_notes',
                            'reference_id' => $deliveryNote->id,
                            'idempotency_key' => 'DN-REV-' . $deliveryNote->id . '-' . $dItem->id,
                        ]);
                    }
                }

                if ($dItem->sales_order_item_id) {
                    $orderItem = SalesOrderItem::where('tenant_id', $tenantId)
                        ->where('id', $dItem->sales_order_item_id)
                        ->first();

                    if ($orderItem) {
                        $orderItem->fulfilled_quantity = max(0, $orderItem->fulfilled_quantity - $dItem->quantity);
                        $orderItem->save();
                    }
                }
            }

            // تحديث حالة أمر البيع
            if ($deliveryNote->sales_order_id) {
                $order = SalesOrder::where('tenant_id', $tenantId)
                    ->where('id', $deliveryNote->sales_order_id)
                    ->first();

                if ($order && $order->status !== 'cancelled') {
                    $order->status = 'confirmed';
                    $order->save();
                }
            }

            $deliveryNote->status = 'cancelled';
            $deliveryNote->cancelled_at = now();
            $deliveryNote->cancellation_reason = $reason;
            $deliveryNote->save();

            // إثبات عكس قيد تكلفة المبيعات محاسبياً؛ فشله يلغي الإلغاء كله بدل ترك أرصدة معلقة
            if ($totalReversalCogs > 0) {
                app(\App\Services\AccountingService::class)->postSalesDeliveryCOGSReversal($tenantId, $deliveryNote, $totalReversalCogs, $reason);
            }

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'sales_delivery_cancelled',
                'auditable_type' => 'sales_delivery_notes',
                'auditable_id' => $deliveryNote->id,
                'new_values' => ['reason' => $reason],
            ]);

            return $deliveryNote;
        });
    }

    /**
     * تسجيل سند قبض مالي من العميل وتخصيصه على الفواتير
     */
    public function recordCustomerPayment(array $data): PaymentVoucher
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($data, $tenantId) {
            $customer = Customer::where('tenant_id', $tenantId)->findOrFail($data['customer_id']);
            $amount = round((float) $data['amount'], 4);
            if ($amount <= 0) {
                throw new InvalidArgumentException('مبلغ سند القبض يجب أن يكون أكبر من الصفر.');
            }

            $accounting = app(AccountingService::class);
            $paymentMethod = $data['payment_method'] ?? 'cash';
            $cashMapping = in_array($paymentMethod, ['bank_transfer', 'card'], true) ? 'default_bank' : 'default_cash';
            $cashAccount = !empty($data['account_id'])
                ? ChartOfAccount::withoutGlobalScopes()
                    ->where('tenant_id', $tenantId)
                    ->where('id', $data['account_id'])
                    ->where('is_active', true)
                    ->where('is_postable', true)
                    ->firstOrFail()
                : $accounting->getMappedAccount($tenantId, $cashMapping);
            $arAccount = $accounting->getMappedAccount($tenantId, 'ar_control');

            $voucherNumber = $data['voucher_number'] ?? DocumentNumber::next(null, 'receipt_voucher', 'RCV');
            $voucher = PaymentVoucher::create([
                'tenant_id' => $tenantId,
                'voucher_number' => $voucherNumber,
                'voucher_type' => 'receipt',
                'party_type' => 'customer',
                'party_id' => $customer->id,
                'party_name' => $customer->name,
                'payment_method' => $paymentMethod,
                'account_id' => $cashAccount->id,
                'amount' => $amount,
                'voucher_date' => $data['voucher_date'] ?? now()->toDateString(),
                'notes' => $data['notes'] ?? null,
                'idempotency_key' => $data['idempotency_key'] ?? null,
            ]);

            $allocations = $data['allocations'] ?? [];
            if (empty($allocations) && !empty($data['sales_invoice_id'])) {
                $allocations = [['sales_invoice_id' => $data['sales_invoice_id'], 'amount' => $amount]];
            } elseif (empty($allocations) && !empty($data['invoice_id'])) {
                $allocations = [['sales_invoice_id' => $data['invoice_id'], 'amount' => $amount]];
            }

            if (empty($allocations)) {
                $unpaidInvoices = SalesInvoice::where('tenant_id', $tenantId)
                    ->where('customer_id', $customer->id)
                    ->whereIn('status', ['issued', 'partially_paid'])
                    ->where('balance_due', '>', 0)
                    ->orderBy('invoice_date', 'asc')
                    ->lockForUpdate()
                    ->get();

                $remainingToAllocate = $amount;
                foreach ($unpaidInvoices as $invoice) {
                    if ($remainingToAllocate <= 0) {
                        break;
                    }
                    $allocationAmount = min($remainingToAllocate, (float) $invoice->balance_due);
                    $allocations[] = ['sales_invoice_id' => $invoice->id, 'amount' => $allocationAmount];
                    $remainingToAllocate -= $allocationAmount;
                }
            }

            $allocatedTotal = 0.0;
            foreach ($allocations as $allocation) {
                $invoiceId = $allocation['sales_invoice_id'] ?? $allocation['invoice_id'] ?? null;
                $allocationAmount = round((float) ($allocation['amount'] ?? 0), 4);
                if (!$invoiceId || $allocationAmount <= 0) {
                    throw new InvalidArgumentException('كل تخصيص دفعة يجب أن يحتوي على فاتورة ومبلغ موجب.');
                }

                $invoice = SalesInvoice::where('tenant_id', $tenantId)
                    ->where('id', $invoiceId)
                    ->lockForUpdate()
                    ->firstOrFail();

                if ($invoice->customer_id !== $customer->id) {
                    throw new InvalidArgumentException('لا يمكن تخصيص سند القبض على فاتورة تخص عميلاً آخر.');
                }
                if ($allocationAmount > (float) $invoice->balance_due + 0.0001) {
                    throw new InvalidArgumentException("مبلغ التخصيص يتجاوز الرصيد المستحق على الفاتورة {$invoice->invoice_number}.");
                }

                $invoice->paid_amount = round((float) $invoice->paid_amount + $allocationAmount, 4);
                $invoice->balance_due = max(0, round((float) $invoice->total_amount - (float) $invoice->paid_amount, 4));
                $invoice->status = $invoice->balance_due <= 0.0001 ? 'paid' : 'partially_paid';
                $invoice->save();

                PaymentVoucherAllocation::create([
                    'tenant_id' => $tenantId,
                    'payment_voucher_id' => $voucher->id,
                    'sales_invoice_id' => $invoice->id,
                    'amount' => $allocationAmount,
                ]);
                $allocatedTotal += $allocationAmount;
            }

            if ($allocatedTotal > $amount + 0.0001) {
                throw new InvalidArgumentException('إجمالي تخصيصات سند القبض يتجاوز مبلغ السند.');
            }

            // A receipt is not committed unless its balanced GL journal is committed too.
            $accounting->createJournalEntry([
                'entry_number' => 'JE-RCV-' . $voucher->voucher_number,
                'description' => "سند قبض عميل {$voucher->voucher_number} - {$customer->name}",
                'reference_type' => 'payment_vouchers',
                'reference_id' => $voucher->id,
                'entry_date' => $voucher->voucher_date ? $voucher->voucher_date->toDateString() : now()->toDateString(),
                'lines' => [
                    [
                        'account_id' => $cashAccount->id,
                        'debit' => $amount,
                        'credit' => 0,
                        'description' => "سند قبض من العميل {$customer->name} برقم {$voucher->voucher_number}",
                    ],
                    [
                        'account_id' => $arAccount->id,
                        'debit' => 0,
                        'credit' => $amount,
                        'description' => "سداد مديونية العميل {$customer->name} بموجب سند قبض {$voucher->voucher_number}",
                        'party_type' => 'customer',
                        'party_id' => $customer->id,
                    ],
                ],
            ]);

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'customer_payment_recorded',
                'auditable_type' => 'payment_vouchers',
                'auditable_id' => $voucher->id,
                'new_values' => ['amount' => $amount, 'customer_id' => $customer->id],
            ]);

            return $voucher->load(['allocations.salesInvoice', 'account']);
        });
    }

    /**
     * إلغاء وعكس سند القبض وإعادة فتح أرصدة الفواتير المرتبطة
     */
    public function reverseCustomerPayment(string $voucherId, string $reason): PaymentVoucher
    {
        $tenantId = app('current_tenant_id');

        return DB::transaction(function () use ($voucherId, $reason, $tenantId) {
            $voucher = PaymentVoucher::where('tenant_id', $tenantId)
                ->where('id', $voucherId)
                ->where('voucher_type', 'receipt')
                ->lockForUpdate()
                ->firstOrFail();

            if (str_starts_with($voucher->notes ?? '', '[REVERSED]')) {
                throw new InvalidArgumentException("سند القبض معكوس مسبقاً");
            }

            // عكس التخصيصات وإعادة الرصيد المستحق للفواتير
            foreach ($voucher->allocations as $alloc) {
                $invoice = SalesInvoice::where('tenant_id', $tenantId)
                    ->where('id', $alloc->sales_invoice_id)
                    ->lockForUpdate()
                    ->first();

                if ($invoice) {
                    $invoice->paid_amount = max(0, round($invoice->paid_amount - $alloc->amount, 4));
                    $invoice->balance_due = max(0, round($invoice->total_amount - $invoice->paid_amount, 4));
                    $invoice->status = ($invoice->paid_amount <= 0.0001) ? 'issued' : 'partially_paid';
                    $invoice->save();
                }
            }

            $voucher->notes = '[REVERSED] ' . $reason . ' | ' . ($voucher->notes ?? '');
            $voucher->save();

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'customer_payment_reversed',
                'auditable_type' => 'payment_vouchers',
                'auditable_id' => $voucher->id,
                'new_values' => ['reason' => $reason],
            ]);

            return $voucher;
        });
    }

    /**
     * إنشاء إشعار دائن صريح
     */
    public function createCreditNote(array $data): CreditNote
    {
        $tenantId = $data['tenant_id'] ?? (app()->bound('current_tenant_id') ? app('current_tenant_id') : null);

        return DB::transaction(function () use ($data, $tenantId) {
            $customerId = $data['customer_id'] ?? null;
            $salesInvoiceId = $data['sales_invoice_id'] ?? null;
            $salesReturnId = $data['sales_return_id'] ?? null;

            $creditNoteNumber = $data['credit_note_number'] ?? DocumentNumber::next(null, 'credit_note', 'CN');

            $subtotal = (float) ($data['subtotal'] ?? $data['amount'] ?? 0);
            $taxAmount = (float) ($data['tax_amount'] ?? 0);
            $totalAmount = round($subtotal + $taxAmount, 4);

            $creditNote = CreditNote::create([
                'tenant_id' => $tenantId,
                'credit_note_number' => $creditNoteNumber,
                'customer_id' => $customerId,
                'sales_invoice_id' => $salesInvoiceId,
                'sales_return_id' => $salesReturnId,
                'subtotal' => $subtotal,
                'tax_amount' => $taxAmount,
                'total_amount' => $totalAmount,
                'status' => 'issued',
                'credit_note_date' => $data['credit_note_date'] ?? now()->toDateString(),
                'notes' => $data['notes'] ?? null,
            ]);

            AuditLog::create([
                'tenant_id' => $tenantId,
                'user_id' => auth()->id(),
                'action' => 'credit_note_created',
                'auditable_type' => 'credit_notes',
                'auditable_id' => $creditNote->id,
                'new_values' => ['total_amount' => $totalAmount],
            ]);

            // إثبات قيد محاسبي لإشعار الدائن إذا كان المبلغ > 0
            if ($totalAmount > 0) {
                app(\App\Services\AccountingService::class)->postCreditNote($tenantId, $creditNote);
            }

            return $creditNote;
        });
    }

    /**
     * قائمة الإشعارات الدائنة
     */
    public function getCreditNotes()
    {
        $tenantId = app('current_tenant_id');

        return CreditNote::where('tenant_id', $tenantId)
            ->with(['customer', 'salesInvoice', 'salesReturn'])
            ->latest()
            ->paginate(20);
    }

    /**
     * قائمة سندات القبض والدفعات
     */
    public function getPayments()
    {
        $tenantId = app('current_tenant_id');

        return PaymentVoucher::where('tenant_id', $tenantId)
            ->where('voucher_type', 'receipt')
            ->where('party_type', 'customer')
            ->with(['allocations.salesInvoice', 'account'])
            ->latest()
            ->paginate(20);
    }

    /**
     * فحص باركود فوري للـ POS
     */
    public function barcodeLookup(string $barcode, ?array $branchIds = null): ?array
    {
        $tenantId = app('current_tenant_id');

        $variantQuery = ProductVariant::where('tenant_id', $tenantId)
            ->where('barcode', $barcode);
        if ($branchIds !== null) {
            $variantQuery->whereHas('inventoryItems', fn ($itemQuery) => $itemQuery
                ->where('tenant_id', $tenantId)
                ->whereHas('warehouse', fn ($warehouseQuery) => $warehouseQuery->whereIn('branch_id', $branchIds)));
        }
        $variant = $variantQuery->with(['garmentModel', 'size', 'color'])->first();

        if (!$variant) {
            $itemQuery = InventoryItem::where('tenant_id', $tenantId)
                ->where('barcode', $barcode);
            if ($branchIds !== null) {
                $itemQuery->whereHas('warehouse', fn ($warehouseQuery) => $warehouseQuery->whereIn('branch_id', $branchIds));
            }
            $invItem = $itemQuery->with(['variant.garmentModel', 'variant.size', 'variant.color'])->first();

            if ($invItem && $invItem->variant) {
                $variant = $invItem->variant;
            }
        }

        if (!$variant) {
            return null;
        }

        $stockQuery = InventoryItem::where('tenant_id', $tenantId)
            ->where('variant_id', $variant->id);
        if ($branchIds !== null) {
            $stockQuery->whereHas('warehouse', fn ($warehouseQuery) => $warehouseQuery->whereIn('branch_id', $branchIds));
        }
        $stock = $stockQuery->sum('current_balance');

        return [
            'id' => $variant->id,
            'name' => ($variant->garmentModel?->name ?? 'Garment') . ' - ' . ($variant->size?->name ?? '') . ' / ' . ($variant->color?->name ?? ''),
            'sku' => $variant->sku,
            'barcode' => $variant->barcode,
            'price' => (float) ($variant->retail_price ?? $variant->wholesale_price ?? 0),
            'wholesale_price' => (float) $variant->wholesale_price,
            'retail_price' => (float) $variant->retail_price,
            'current_stock' => (float) $stock,
            'variant' => $variant,
        ];
    }
}


