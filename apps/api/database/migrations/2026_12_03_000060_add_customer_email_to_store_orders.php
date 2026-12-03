<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('store_orders') && !Schema::hasColumn('store_orders', 'customer_email')) {
            Schema::table('store_orders', function (Blueprint $table) {
                $table->string('customer_email', 255)->nullable()->after('customer_phone');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('store_orders', 'customer_email')) {
            Schema::table('store_orders', function (Blueprint $table) {
                $table->dropColumn('customer_email');
            });
        }
    }
};
