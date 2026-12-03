<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // خلف بروكسي Railway: بدون ذلك يظهر كل المستخدمين بعنوان IP واحد
        // (فتُطبق حدود المحاولات على الجميع معاً أو يمكن تجاوزها).
        $trustedProxies = env('TRUSTED_PROXIES');
        $middleware->trustProxies(
            at: $trustedProxies
                ? array_map('trim', explode(',', $trustedProxies))
                : ['127.0.0.1', '::1', '10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16', 'fc00::/7'],
            headers: Request::HEADER_X_FORWARDED_FOR
                | Request::HEADER_X_FORWARDED_HOST
                | Request::HEADER_X_FORWARDED_PORT
                | Request::HEADER_X_FORWARDED_PROTO
        );

        // مصادقة الويب بكوكي httpOnly: تُفعَّل فقط لطلبات الدومينات في SANCTUM_STATEFUL_DOMAINS،
        // وأي عميل آخر (موبايل/API) يظل على Bearer token.
        $middleware->statefulApi();

        $middleware->append(\App\Http\Middleware\AssignCorrelationId::class);

        $middleware->alias([
            'role' => \App\Http\Middleware\EnsureRole::class,
            'quota' => \App\Http\Middleware\EnsureTenantWithinUsageLimit::class,
            'marketplace.entitled' => \App\Http\Middleware\EnsureTenantHasMarketplaceEntitlement::class,
            'feature' => \App\Http\Middleware\EnsureFeatureEntitlement::class,
        ]);

        // منع إعادة توجيه طلبات الـ API إلى صفحة ويب غير موجودة
        $middleware->redirectGuestsTo(function (Request $request) {
            return null;
        });
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );

        // عدم تسريب تفاصيل الاستثناءات غير المتوقعة (SQL، مسارات الملفات) في استجابات الـ API
        $exceptions->render(function (\Throwable $e, Request $request) {
            if (!config('app.debug') && ($request->is('api/*') || $request->expectsJson())) {
                // HttpResponseException تغلّف استجابة جاهزة (مثل 429 من حدود الطلبات
                // المخصصة) — تُمرَّر لمعالج Laravel ليُخرج استجابتها كما هي.
                $handled = $e instanceof \Illuminate\Validation\ValidationException
                    || $e instanceof \Illuminate\Auth\AuthenticationException
                    || $e instanceof \Illuminate\Auth\Access\AuthorizationException
                    || $e instanceof \Illuminate\Database\Eloquent\ModelNotFoundException
                    || $e instanceof \Illuminate\Http\Exceptions\HttpResponseException
                    || $e instanceof \Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

                if (!$handled) {
                    \Illuminate\Support\Facades\Log::error('Unhandled API exception', [
                        'exception' => get_class($e),
                        'message' => $e->getMessage(),
                        'file' => $e->getFile() . ':' . $e->getLine(),
                    ]);

                    return response()->json([
                        'message' => \App\Support\SafeExceptionMessage::GENERIC,
                        'status' => 500,
                    ], 500);
                }
            }

            return null;
        });

        // إرجاع استجابة JSON موحدة 401 عند عدم مصادقة طلبات الـ API
        $exceptions->render(function (\Illuminate\Auth\AuthenticationException $e, Request $request) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'message' => 'Unauthenticated.',
                    'status' => 401,
                ], 401);
            }
        });
    })->create();
