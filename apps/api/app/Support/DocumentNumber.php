<?php

namespace App\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * أرقام المستندات المتسلسلة لكل مستأجر.
 *
 * كل نوع مستند يحصل على تسلسل مستقل داخل نطاق المستأجر والفترة (يوم افتراضياً)،
 * فيصدر الرقم على شكل PREFIX-YYYYMMDD-0001 ولا يتكرر بين مستأجرين أو بين عمليتين
 * متزامنتين. التسلسل يتحمل الفجوات (لا يعيد الاستخدام) لأن التفرد هو الشرط الحاسم.
 */
class DocumentNumber
{
    public static function next(?string $tenantId, string $documentType, string $prefix, ?string $period = null): string
    {
        $tenantId = $tenantId ?: (app()->bound('current_tenant_id') ? app('current_tenant_id') : null);
        $tenantKey = $tenantId ?: 'platform';
        $period = $period ?: date('Ymd');

        $scope = [
            'tenant_key' => $tenantKey,
            'document_type' => $documentType,
            'period' => $period,
        ];

        // إنشاء صف العدّاد مرة واحدة، ثم زيادته ذرياً داخل نفس المعاملة.
        $exists = DB::table('document_sequences')->where($scope)->lockForUpdate()->exists();
        if (!$exists) {
            try {
                DB::table('document_sequences')->insert($scope + [
                    'id' => (string) Str::uuid(),
                    'last_value' => 0,
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            } catch (\Throwable) {
                // صف أُنشئ بالتوازي: الزيادة الذرية أدناه كافية.
            }
        }

        DB::table('document_sequences')->where($scope)->increment('last_value');
        $value = (int) DB::table('document_sequences')->where($scope)->value('last_value');

        return sprintf('%s-%s-%04d', $prefix, $period, $value);
    }
}
