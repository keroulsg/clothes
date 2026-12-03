<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // 1. ترقية وتوسيع جدول عمولات المنصة لتسجيل نوع الطرف المكلف وحالة سداد إنستاباي
        Schema::table('marketplace_commissions', function (Blueprint $table) {
            if (!Schema::hasColumn('marketplace_commissions', 'payer_type')) {
                $table->string('payer_type', 20)->default('requester')->after('status')->index(); // requester | provider
            }
            if (!Schema::hasColumn('marketplace_commissions', 'paid_at')) {
                $table->timestamp('paid_at')->nullable()->after('payer_type');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'paid_amount')) {
                $table->decimal('paid_amount', 14, 4)->default(0.0000)->after('paid_at');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'payment_submitted_at')) {
                $table->timestamp('payment_submitted_at')->nullable()->after('paid_amount');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'reviewed_by')) {
                $table->unsignedBigInteger('reviewed_by')->nullable()->after('payment_submitted_at')->index();
            }
            if (!Schema::hasColumn('marketplace_commissions', 'reviewed_at')) {
                $table->timestamp('reviewed_at')->nullable()->after('reviewed_by');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable()->after('reviewed_at');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'payment_notes')) {
                $table->text('payment_notes')->nullable()->after('rejection_reason');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'admin_notes')) {
                $table->text('admin_notes')->nullable()->after('payment_notes');
            }
        });

        // 2. سجل تقديمات إثباتات سداد العمولات عبر إنستاباي (Marketplace Commission Payment Submissions)
        if (!Schema::hasTable('marketplace_commission_submissions')) {
            Schema::create('marketplace_commission_submissions', function (Blueprint $table) {
                $table->uuid('id')->primary();
                $table->uuid('commission_id')->index();
                $table->uuid('tenant_id')->index();
                $table->unsignedBigInteger('submitted_by')->nullable()->index();
                $table->string('transfer_reference', 100);
                $table->timestamp('transfer_date');
                $table->decimal('transfer_amount', 14, 4);
                $table->string('receipt_file_path', 255);
                $table->string('receipt_original_name', 255);
                $table->string('receipt_mime_type', 100);
                $table->unsignedBigInteger('receipt_file_size');
                $table->text('notes')->nullable();
                $table->string('status', 32)->default('pending_review'); // pending_review, approved, rejected
                $table->unsignedBigInteger('reviewed_by')->nullable()->index();
                $table->timestamp('reviewed_at')->nullable();
                $table->text('rejection_reason')->nullable();
                $table->text('admin_notes')->nullable();
                $table->timestamps();

                $table->foreign('commission_id')->references('id')->on('marketplace_commissions')->onDelete('cascade');
                $table->foreign('tenant_id')->references('id')->on('tenants')->onDelete('cascade');
                $table->foreign('submitted_by')->references('id')->on('users')->onDelete('set null');
                $table->foreign('reviewed_by')->references('id')->on('users')->onDelete('set null');
            });
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('marketplace_commission_submissions');

        if (Schema::hasTable('marketplace_commissions')) {
            Schema::table('marketplace_commissions', function (Blueprint $table) {
                $columns = [
                    'payer_type',
                    'paid_at',
                    'paid_amount',
                    'payment_submitted_at',
                    'reviewed_by',
                    'reviewed_at',
                    'rejection_reason',
                    'payment_notes',
                    'admin_notes',
                ];
                foreach ($columns as $column) {
                    if (Schema::hasColumn('marketplace_commissions', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }
    }
};
