<?php

namespace App\Support;

use App\Exceptions\IdempotencyCollisionException;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

/**
 * يحوّل الاستثناء إلى رسالة صالحة للعرض للمستخدم.
 *
 * رسائل أخطاء النطاق (InvalidArgumentException / RuntimeException من منطق العمل /
 * HttpException / IdempotencyCollision) تُعرض كما هي، أما أخطاء قاعدة البيانات
 * والملفات والأخطاء غير المتوقعة فتُسجل في اللوج وتُستبدل برسالة عامة حتى لا
 * تتسرب تفاصيل SQL أو المسارات إلى المتصفح.
 */
class SafeExceptionMessage
{
    public const GENERIC = 'حدث خطأ غير متوقع أثناء تنفيذ الطلب. يرجى المحاولة لاحقاً أو التواصل مع الدعم.';

    public static function for(\Throwable $e): string
    {
        if (self::isUserFacing($e)) {
            return $e->getMessage();
        }

        Log::error('Unhandled API exception', [
            'exception' => get_class($e),
            'message' => $e->getMessage(),
            'file' => $e->getFile() . ':' . $e->getLine(),
        ]);

        return self::GENERIC;
    }

    public static function isUserFacing(\Throwable $e): bool
    {
        // أخطاء قاعدة البيانات (SQL، أسماء الجداول) وأخطاء النموذج غير الموجود
        // وأخطاء PHP الداخلية (Error/TypeError) لا تُعرض أبداً للمستخدم.
        if ($e instanceof \PDOException
            || $e instanceof \Illuminate\Database\QueryException
            || $e instanceof \Illuminate\Database\Eloquent\ModelNotFoundException
            || $e instanceof \Error) {
            return false;
        }

        // كود العمل يرمي \Exception (أو RuntimeException / InvalidArgumentException)
        // برسائل مكتوبة للمستخدم، فتُعرض كما هي. أي استثناء آخر يُستبدل بالرسالة العامة.
        return $e instanceof \Exception;
    }
}
