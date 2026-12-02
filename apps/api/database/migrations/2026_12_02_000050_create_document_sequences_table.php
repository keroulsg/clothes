<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * عدّاد مستندات متسلسل لكل مستأجر: أرقام الفواتير وأوامر التشغيل والقيود
     * تُولّد من تسلسل واحد لكل (مستأجر، نوع مستند، فترة) بدلاً من لاحقة عشوائية
     * قد تتكرر أو تُربك المطابقة مع الدفاتر.
     */
    public function up(): void
    {
        Schema::create('document_sequences', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('tenant_key', 64);
            $table->string('document_type', 48);
            $table->string('period', 16);
            $table->unsignedBigInteger('last_value')->default(0);
            $table->timestamps();

            $table->unique(['tenant_key', 'document_type', 'period'], 'document_sequences_scope_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('document_sequences');
    }
};
