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
        // QueryException يمتد من PDOException، وهو بدوره RuntimeException، فيُستثنى صراحةً
        if ($e instanceof \PDOException) {
            return false;
        }

        return $e instanceof \InvalidArgumentException
            || $e instanceof IdempotencyCollisionException
            || $e instanceof HttpExceptionInterface
            || $e instanceof \RuntimeException;
    }
}
