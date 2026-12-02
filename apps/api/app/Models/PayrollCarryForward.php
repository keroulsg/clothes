<?php

namespace App\Models;

use App\Models\Traits\BelongsToTenant;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * رصيد خصم مرحّل من فترة رواتب سابقة لم يغطه أجر العامل.
 */
class PayrollCarryForward extends Model
{
    use HasFactory, HasUuids, BelongsToTenant;

    protected $fillable = [
        'tenant_id',
        'employee_id',
        'origin_payroll_id',
        'settled_payroll_id',
        'original_amount',
        'remaining_amount',
        'status',
    ];

    protected $casts = [
        'original_amount' => 'decimal:4',
        'remaining_amount' => 'decimal:4',
    ];

    public function employee(): BelongsTo
    {
        return $this->belongsTo(Employee::class);
    }

    public function originPayroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class, 'origin_payroll_id');
    }

    public function settledPayroll(): BelongsTo
    {
        return $this->belongsTo(Payroll::class, 'settled_payroll_id');
    }
}
