<?php

namespace App\Models;

use App\Models\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MarketplaceCommission extends Model
{
    use HasFactory, HasUuids, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'rfq_id',
        'rfq_bid_id',
        'job_order_id',
        'gross_amount',
        'commission_rate',
        'commission_amount',
        'status',
        'payer_type',
        'due_date',
        'activated_at',
        'escalation_level',
        'last_escalated_at',
        'extended_due_date',
        'extension_reason',
        'extended_by',
        'paid_at',
        'paid_amount',
        'payment_submitted_at',
        'reviewed_by',
        'reviewed_at',
        'rejection_reason',
        'payment_notes',
        'admin_notes',
    ];

    protected $casts = [
        'gross_amount' => 'decimal:4',
        'commission_rate' => 'decimal:2',
        'commission_amount' => 'decimal:4',
        'paid_amount' => 'decimal:4',
        'due_date' => 'datetime',
        'activated_at' => 'datetime',
        'last_escalated_at' => 'datetime',
        'extended_due_date' => 'datetime',
        'paid_at' => 'datetime',
        'payment_submitted_at' => 'datetime',
        'reviewed_at' => 'datetime',
    ];

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    public function rfq(): BelongsTo
    {
        return $this->belongsTo(Rfq::class, 'rfq_id');
    }

    public function bid(): BelongsTo
    {
        return $this->belongsTo(RfqBid::class, 'rfq_bid_id');
    }

    public function jobOrder(): BelongsTo
    {
        return $this->belongsTo(JobOrder::class, 'job_order_id');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function extendedByUser(): BelongsTo
    {
        return $this->belongsTo(User::class, 'extended_by');
    }

    public function submissions()
    {
        return $this->hasMany(MarketplaceCommissionSubmission::class, 'commission_id')->withoutGlobalScopes()->orderBy('created_at', 'desc');
    }

    public function latestSubmission()
    {
        return $this->hasOne(MarketplaceCommissionSubmission::class, 'commission_id')->withoutGlobalScopes()->latestOfMany();
    }

    /**
     * هل تجاوزت العمولة موعد الاستحقاق وهي غير مسددة وليست قيد المراجعة
     */
    public function isOverdue(): bool
    {
        if (in_array($this->status, ['paid', 'waived', 'cancelled', 'provisional', 'payment_submitted', 'under_review'], true)) {
            return false;
        }

        return $this->due_date !== null && now()->gt($this->due_date);
    }

    /**
     * عدد أيام التأخير عن موعد الاستحقاق
     */
    public function daysOverdue(): int
    {
        if (!$this->isOverdue()) {
            return 0;
        }

        return (int) now()->diffInDays($this->due_date);
    }
}
