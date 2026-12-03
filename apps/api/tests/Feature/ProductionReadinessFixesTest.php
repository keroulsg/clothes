<?php

namespace Tests\Feature;

use App\Mail\PasswordResetCodeMail;
use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
use Tests\TestCase;

/**
 * اختبارات تراجع لإصلاحات جاهزية الإنتاج:
 * 1) إرسال رمز استعادة كلمة المرور بالبريد فعلياً.
 * 2) عدم وجود أي Fallback يعرض متجر شركة أخرى لمعرّف مجهول.
 * 3) حد الطلبات يعيد 429 (وليس 500) حتى مع إيقاف وضع التصحيح.
 */
class ProductionReadinessFixesTest extends TestCase
{
    use RefreshDatabase;

    private function makeTenant(array $overrides = []): Tenant
    {
        return Tenant::create(array_merge([
            'code' => 'FIX-T01',
            'name' => 'شركة الإصلاحات للملابس',
            'subdomain' => 'fixes-tenant',
            'status' => 'active',
            'plan_tier' => 'enterprise',
            'settings' => [
                'subscription' => [
                    'is_paid' => true,
                    'status' => 'active',
                ],
            ],
        ], $overrides));
    }

    public function test_forgot_password_sends_reset_code_by_email(): void
    {
        Mail::fake();

        $tenant = $this->makeTenant();
        User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مستخدم البريد',
            'email' => 'mail.reset@test.com',
            'password' => Hash::make('OldPassword123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        $response = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'mail.reset@test.com',
        ]);

        $response->assertStatus(200);
        $token = $response->json('debug_token');
        $this->assertNotEmpty($token);

        // الرسالة أُرسلت فعلاً إلى البريد الصحيح وتحمل الرمز نفسه المخزن (بعد تجزئته)
        Mail::assertSent(PasswordResetCodeMail::class, function (PasswordResetCodeMail $mail) use ($token) {
            return $mail->hasTo('mail.reset@test.com')
                && $mail->code === $token
                && str_contains($mail->content()->htmlString, $token);
        });

        $record = DB::table('password_reset_tokens')->where('email', 'mail.reset@test.com')->first();
        $this->assertNotNull($record);
        $this->assertTrue(Hash::check($token, $record->token));
    }

    public function test_forgot_password_does_not_email_unknown_addresses(): void
    {
        Mail::fake();

        $response = $this->postJson('/api/v1/auth/forgot-password', [
            'email' => 'ghost@nowhere.com',
        ]);

        // استجابة آمنة موحدة، لكن لا رسالة تُرسل لبريد غير مسجل
        $response->assertStatus(200);
        Mail::assertNothingSent();
    }

    public function test_unknown_storefront_slug_returns_404_and_never_another_tenants_store(): void
    {
        $tenant = $this->makeTenant([
            'name' => 'متجر الضحية المميز جداً',
            'subdomain' => 'victim-store',
        ]);

        foreach (['nile-store', 'default', 'delta', 'no-such-store-xyz'] as $slug) {
            $response = $this->getJson('/api/v1/storefront/public/' . $slug, ['Host' => 'localhost']);

            $response->assertStatus(404);
            $this->assertEquals('StorefrontNotFound', $response->json('error'));
            $this->assertStringNotContainsString('متجر الضحية المميز جداً', $response->getContent());
        }

        // المعرّف الحقيقي ما زال يعمل
        $real = $this->getJson('/api/v1/storefront/public/victim-store', ['Host' => 'localhost']);
        $this->assertNotEquals(404, $real->status());
    }

    public function test_throttled_login_returns_429_when_debug_is_off(): void
    {
        // الوضع الفعلي في الإنتاج وفي CI: APP_DEBUG=false
        config(['app.debug' => false]);

        $tenant = $this->makeTenant();
        User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مستخدم الحد',
            'email' => 'throttle.user@test.com',
            'password' => Hash::make('CorrectPassword123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        $lastStatus = null;
        for ($i = 0; $i < 11; $i++) {
            $lastStatus = $this->postJson('/api/v1/auth/login', [
                'email' => 'throttle.user@test.com',
                'password' => 'WrongPassword!' . $i,
            ])->status();
        }

        $this->assertSame(429, $lastStatus);
    }
}
