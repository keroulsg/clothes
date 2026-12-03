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
        Schema::table('marketplace_commissions', function (Blueprint $table) {
            if (!Schema::hasColumn('marketplace_commissions', 'due_date')) {
                $table->timestamp('due_date')->nullable()->after('paid_amount')->index();
            }
            if (!Schema::hasColumn('marketplace_commissions', 'activated_at')) {
                $table->timestamp('activated_at')->nullable()->after('due_date');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'escalation_level')) {
                $table->string('escalation_level', 32)->default('none')->after('activated_at')->index(); // none, reminder, warning, restricted, admin_review
            }
            if (!Schema::hasColumn('marketplace_commissions', 'last_escalated_at')) {
                $table->timestamp('last_escalated_at')->nullable()->after('escalation_level');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'extended_due_date')) {
                $table->timestamp('extended_due_date')->nullable()->after('last_escalated_at');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'extension_reason')) {
                $table->text('extension_reason')->nullable()->after('extended_due_date');
            }
            if (!Schema::hasColumn('marketplace_commissions', 'extended_by')) {
                $table->unsignedBigInteger('extended_by')->nullable()->after('extension_reason')->index();
                $table->foreign('extended_by')->references('id')->on('users')->onDelete('set null');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('marketplace_commissions', function (Blueprint $table) {
            $cols = [
                'due_date',
                'activated_at',
                'escalation_level',
                'last_escalated_at',
                'extended_due_date',
                'extension_reason',
                'extended_by',
            ];
            foreach ($cols as $col) {
                if (Schema::hasColumn('marketplace_commissions', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
