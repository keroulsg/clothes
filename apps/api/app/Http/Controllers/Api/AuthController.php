<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\PasswordResetCodeMail;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;

class AuthController extends Controller
{
    /**
     * طلب استعادة كلمة المرور وإصدار رمز آمن مؤقت (Password Recovery Request)
     */
    public function forgotPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
        ]);

        $email = strtolower(trim($validated['email']));

        // حد لكل بريد حتى لا تُستخدم النقطة لإغراق بريد المستخدم برسائل
        if (RateLimiter::tooManyAttempts('password-reset-request:' . $email, 3)) {
            return response()->json([
                'error' => 'TooManyRequests',
                'message' => 'تم طلب رمز استعادة أكثر من مرة. يرجى الانتظار قبل المحاولة مجدداً.',
            ], 429);
        }
        RateLimiter::hit('password-reset-request:' . $email, 3600);

        $user = User::where('email', $email)->first();

        // Safe Response: Don't reveal whether user exists (OWASP standard)
        if (!$user) {
            return response()->json([
                'message' => 'إذا كان البريد الإلكتروني مسجلاً لدينا، فستتلقى تعليمات استعادة كلمة المرور قريباً.',
                'status' => 'sent',
            ], 200);
        }

        // Generate 6-digit numeric verification code (OTP) for user-friendly & secure recovery
        $token = (string) random_int(100000, 999999);

        // Store or update in password_reset_tokens
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $email],
            [
                'token' => Hash::make($token),
                'created_at' => Carbon::now(),
            ]
        );

        // إرسال الرمز بالبريد — من دونه لا تكتمل استعادة كلمة المرور إطلاقاً.
        // فشل الإرسال يُسجَّل ولا يُسرَّب للعميل حتى لا تنعرف حالة الحساب من الاستجابة.
        try {
            Mail::to($email)->send(new PasswordResetCodeMail($token));
        } catch (\Throwable $e) {
            Log::error("Failed to send password reset email to [{$email}]: " . $e->getMessage(), [
                'exception' => get_class($e),
            ]);
        }

        Log::info("Password reset requested for [{$email}]. Token generated.");

        $response = [
            'message' => 'إذا كان البريد الإلكتروني مسجلاً لدينا، فستتلقى تعليمات استعادة كلمة المرور قريباً.',
            'status' => 'sent',
        ];

        // إرجاع الرمز في بيئة التطوير والاختبار فقط، ولا يُعاد أبداً في الإنتاج حتى لو كان APP_DEBUG مفعلاً
        if (app()->environment('local', 'testing')) {
            $response['debug_token'] = $token;
            $response['debug_email'] = $email;
        }

        return response()->json($response, 200);
    }

    /**
     * إعادة تعيين كلمة المرور واستهلاك الرمز (Password Reset & Token Invalidation)
     */
    public function resetPassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email',
            'token' => 'required|string',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $email = strtolower(trim($validated['email']));

        // منع تخمين رمز الاستعادة (6 أرقام) عبر محاولات غير محدودة
        $attemptKey = 'password-reset-attempt:' . $email;
        if (RateLimiter::tooManyAttempts($attemptKey, 10)) {
            return response()->json([
                'error' => 'TooManyRequests',
                'message' => 'تم تجاوز عدد محاولات إدخال الرمز. يرجى طلب رمز جديد بعد قليل.',
            ], 429);
        }

        $record = DB::table('password_reset_tokens')->where('email', $email)->first();

        if (!$record) {
            return response()->json([
                'error' => 'InvalidResetToken',
                'message' => 'رمز استعادة كلمة المرور غير صالح أو تم استخدامه مسبقاً.',
            ], 422);
        }

        // Check 60-minute expiration
        $createdAt = Carbon::parse($record->created_at);
        if ($createdAt->addMinutes(60)->isPast()) {
            DB::table('password_reset_tokens')->where('email', $email)->delete();
            return response()->json([
                'error' => 'ExpiredResetToken',
                'message' => 'انتهت صلاحية رمز الاستعادة (المدة القصوى 60 دقيقة). يرجى طلب رمز جديد.',
            ], 422);
        }

        // Verify token against hash
        if (!Hash::check($validated['token'], $record->token)) {
            RateLimiter::hit($attemptKey, 900);
            return response()->json([
                'error' => 'InvalidResetToken',
                'message' => 'رمز استعادة كلمة المرور غير صحيح.',
            ], 422);
        }

        // Find user and update password
        $user = User::where('email', $email)->first();
        if (!$user) {
            return response()->json([
                'error' => 'UserNotFound',
                'message' => 'المستخدم المرتبط بهذا البريد غير موجود.',
            ], 404);
        }

        $user->password = Hash::make($validated['password']);
        $user->save();

        // Invalidate single-use token immediately
        RateLimiter::clear($attemptKey);
        DB::table('password_reset_tokens')->where('email', $email)->delete();

        // Revoke all existing tokens for security
        $user->tokens()->delete();

        Log::info("Password successfully reset and tokens revoked for user [{$email}].");

        return response()->json([
            'message' => 'تم تغيير كلمة المرور بنجاح. يمكنك الآن تسجيل الدخول ببياناتك الجديدة.',
            'status' => 'success',
        ], 200);
    }
}
