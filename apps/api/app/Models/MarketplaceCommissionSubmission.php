<?php

namespace App\Models;

use App\Models\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MarketplaceCommissionSubmission extends Model
{
    use HasFactory, HasUuids, BelongsToTenant;

    protected $fillable = [
        'commission_id',
        'tenant_id',
        'submitted_by',
        'transfer_reference',
        'transfer_date',
        'transfer_amount',
        'receipt_file_path',
        'receipt_original_name',
        'receipt_mime_type',
        'receipt_file_size',
        'notes',
        'status',
        'reviewed_by',
        'reviewed_at',
        'rejection_reason',
        'admin_notes',
    ];

    protected $casts = [
        'transfer_date' => 'datetime',
        'transfer_amount' => 'decimal:4',
        'receipt_file_size' => 'integer',
        'reviewed_at' => 'datetime',
    ];

    public function commission(): BelongsTo
    {
        return $this->belongsTo(MarketplaceCommission::class, 'commission_id');
    }

    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class, 'tenant_id');
    }

    public function submitter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'submitted_by');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
