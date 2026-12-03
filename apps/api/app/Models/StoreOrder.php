<?php

namespace App\Models;

use App\Models\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class StoreOrder extends Model
{
    use HasFactory, HasUuids, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'sales_order_id',
        'order_number',
        'customer_name',
        'customer_phone',
        'customer_email',
        'shipping_address',
        'city',
        'payment_method',
        'payment_status',
        'instapay_reference',
        'instapay_receipt_url',
        'payment_reviewed_by',
        'payment_reviewed_by_user_id',
        'payment_reviewed_at',
        'payment_rejection_reason',
        'status',
        'subtotal',
        'shipping_fee',
        'total_amount',
        'inventory_synced',
    ];

    protected $casts = [
        'subtotal' => 'decimal:4',
        'shipping_fee' => 'decimal:4',
        'total_amount' => 'decimal:4',
        'inventory_synced' => 'boolean',
        'payment_reviewed_at' => 'datetime',
    ];

    public function items(): HasMany
    {
        return $this->hasMany(StoreOrderItem::class);
    }

    public function paymentReviewer(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(User::class, 'payment_reviewed_by_user_id');
    }

    public function salesOrder(): \Illuminate\Database\Eloquent\Relations\BelongsTo
    {
        return $this->belongsTo(SalesOrder::class, 'sales_order_id');
    }

    public function paymentSubmissions(): HasMany
    {
        return $this->hasMany(PaymentSubmission::class);
    }
}
