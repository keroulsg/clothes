<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * رصيد الخصومات المرحّل بين فترات الرواتب.
     * عندما تتجاوز الخصومات أجر العامل لا يُسقط الباقي ولا يصبح الصافي سالباً،
     * بل يُرحّل ديناً على العامل يُخصم في الفترة التالية.
     */
    public function up(): void
    {
        Schema::table('payroll_items', function (Blueprint $table) {
            $table->decimal('carried_deduction_in', 14, 4)->default(0);
            $table->decimal('carried_deduction_out', 14, 4)->default(0);
        });

        Schema::create('payroll_carry_forwards', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->uuid('tenant_id')->index();
            $table->uuid('employee_id')->index();
            $table->uuid('origin_payroll_id')->nullable()->index();
            $table->uuid('settled_payroll_id')->nullable()->index();
            $table->decimal('original_amount', 14, 4)->default(0);
            $table->decimal('remaining_amount', 14, 4)->default(0);
            $table->string('status', 20)->default('open'); // open, settled
            $table->timestamps();

            $table->foreign('tenant_id')->references('id')->on('tenants')->onDelete('cascade');
            $table->foreign('employee_id')->references('id')->on('employees')->onDelete('cascade');
            $table->foreign('origin_payroll_id')->references('id')->on('payrolls')->onDelete('set null');
            $table->foreign('settled_payroll_id')->references('id')->on('payrolls')->onDelete('set null');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('payroll_carry_forwards');

        Schema::table('payroll_items', function (Blueprint $table) {
            $table->dropColumn(['carried_deduction_in', 'carried_deduction_out']);
        });
    }
};
