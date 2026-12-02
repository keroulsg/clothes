<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * القبول المباشر (VIP) أصبح عرضاً ينتظر موافقة طالب الخدمة؛ هذا العمود يميّزه عن العروض التنافسية.
     */
    public function up(): void
    {
        Schema::table('rfq_bids', function (Blueprint $table) {
            $table->boolean('is_direct_offer')->default(false);
        });
    }

    public function down(): void
    {
        Schema::table('rfq_bids', function (Blueprint $table) {
            $table->dropColumn('is_direct_offer');
        });
    }
};
