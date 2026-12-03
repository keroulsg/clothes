<?php

namespace App\Support;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\Http\Middleware\EnsureFrontendRequestsAreStateful;
use Laravel\Sanctum\PersonalAccessToken;

/**
 * مصادقة الويب بكوكي httpOnly (Sanctum SPA) مع إبقاء Bearer tokens لتطبيقات الموبايل والـ API.
 *
 * الطلب القادم من واجهة الويب (Origin/Referer ضمن SANCTUM_STATEFUL_DOMAINS) يحصل على جلسة
 * في كوكي httpOnly ولا يُرجَع له أي توكن في الاستجابة. أي عميل آخر يحصل على Bearer token كما كان.
 */
class WebSessionAuth
{
    public static function isStateful(Request $request): bool
    {
        return $request->hasSession() && EnsureFrontendRequestsAreStateful::fromFrontend($request);
    }

    /**
     * يفتح جلسة للمستخدم (ويب) أو يصدر توكن (غير ذلك).
     *
     * @return array{access_token: ?string, token: ?string, token_type: ?string, auth_mode: string}
     */
    public static function establish(Request $request, User $user, string $tokenName = 'auth-token'): array
    {
        if (self::isStateful($request)) {
            Auth::guard('web')->login($user);
            $request->session()->regenerate();

            return ['access_token' => null, 'token' => null, 'token_type' => null, 'auth_mode' => 'cookie'];
        }

        $token = $user->createToken($tokenName)->plainTextToken;

        return ['access_token' => $token, 'token' => $token, 'token_type' => 'Bearer', 'auth_mode' => 'bearer'];
    }

    public static function terminate(Request $request): void
    {
        $user = $request->user();

        if ($user && ($token = $user->currentAccessToken()) instanceof PersonalAccessToken) {
            $token->delete();
        }

        if (self::isStateful($request)) {
            Auth::guard('web')->logout();
            $request->session()->invalidate();
            $request->session()->regenerateToken();
        }
    }
}
