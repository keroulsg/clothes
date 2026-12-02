<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * مفاتيح عدم تكرار لعمليات البيع السريع (POS) وصرف الرواتب، حتى لا تؤدي
     * إعادة إرسال نفس الطلب (شبكة، زر مزدوج، إعادة محاولة) إلى فاتورة أو
     * سند صرف ثانٍ يخصم المخزون أو الأجر مرتين.
     */
    public function up(): void
    {
        if (Schema::hasTable('sales_invoices') && !Schema::hasColumn('sales_invoices', 'idempotency_key')) {
            Schema::table('sales_invoices', function (Blueprint $table) {
                $table->string('idempotency_key', 120)->nullable()->after('notes');
                $table->unique(['tenant_id', 'idempotency_key'], 'uniq_sales_invoices_tenant_idemp');
            });
        }

        if (Schema::hasTable('payroll_payments') && !Schema::hasColumn('payroll_payments', 'idempotency_key')) {
            Schema::table('payroll_payments', function (Blueprint $table) {
                $table->string('idempotency_key', 120)->nullable()->after('notes');
                $table->unique(['tenant_id', 'idempotency_key'], 'uniq_payroll_payments_tenant_idemp');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('sales_invoices') && Schema::hasColumn('sales_invoices', 'idempotency_key')) {
            Schema::table('sales_invoices', function (Blueprint $table) {
                $table->dropUnique('uniq_sales_invoices_tenant_idemp');
                $table->dropColumn('idempotency_key');
            });
        }

        if (Schema::hasTable('payroll_payments') && Schema::hasColumn('payroll_payments', 'idempotency_key')) {
            Schema::table('payroll_payments', function (Blueprint $table) {
                $table->dropUnique('uniq_payroll_payments_tenant_idemp');
                $table->dropColumn('idempotency_key');
            });
        }
    }
};
