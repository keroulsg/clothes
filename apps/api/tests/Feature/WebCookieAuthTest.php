<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Auth;
use Tests\TestCase;

class WebCookieAuthTest extends TestCase
{
    use RefreshDatabase;

    private const WEB_ORIGIN = 'http://localhost:5173';

    private User $owner;

    protected function setUp(): void
    {
        parent::setUp();

        // array driver لا يحتفظ بالجلسة بين الطلبات؛ نستخدم database لاختبار دورة الجلسة فعلياً
        config(['session.driver' => 'database']);

        $tenant = Tenant::create([
            'code' => 'TEN-COOKIE-01',
            'name' => 'مصنع الكوكي',
            'subdomain' => 'cookie-auth',
            'status' => 'active',
        ]);

        $this->owner = User::create([
            'tenant_id' => $tenant->id,
            'name' => 'مالك',
            'email' => 'cookie-owner@example.com',
            'password' => bcrypt('StrongPass123!'),
            'role' => 'company_owner',
            'is_active' => true,
        ]);
    }

    private function credentials(): array
    {
        return ['email' => 'cookie-owner@example.com', 'password' => 'StrongPass123!'];
    }

    public function test_web_login_sets_session_cookie_and_returns_no_token(): void
    {
        $res = $this->withHeaders(['Origin' => self::WEB_ORIGIN, 'Referer' => self::WEB_ORIGIN.'/'])
            ->postJson('/api/v1/auth/login', $this->credentials());

        $res->assertOk()->assertJsonPath('auth_mode', 'cookie')->assertJsonPath('access_token', null);
        $this->assertStringNotContainsString('plainTextToken', $res->getContent());
        $this->assertSame(0, $this->owner->tokens()->count(), 'No bearer token must be minted for web login');

        $cookies = collect($res->headers->getCookies());
        $session = $cookies->first(fn ($c) => str_ends_with($c->getName(), '-session'));
        $this->assertNotNull($session, 'session cookie missing');
        $this->assertTrue($session->isHttpOnly(), 'session cookie must be httpOnly');
    }

    public function test_session_cookie_authenticates_api_calls_and_logout_ends_it(): void
    {
        $headers = ['Origin' => self::WEB_ORIGIN, 'Referer' => self::WEB_ORIGIN.'/'];

        $login = $this->withHeaders($headers)->postJson('/api/v1/auth/login', $this->credentials())->assertOk();
        $cookies = collect($login->headers->getCookies())->mapWithKeys(fn ($c) => [$c->getName() => $c->getValue()]);
        $sessionName = $cookies->keys()->first(fn ($n) => str_ends_with($n, '-session'));
        $sessionId = \DB::table('sessions')->where('user_id', $this->owner->id)->value('id');
        $this->assertNotEmpty($sessionId, 'login must persist a server-side session');

        $this->app['auth']->forgetGuards();

        $me = $this->withHeaders($headers)->withCookie($sessionName, $sessionId)
            ->getJson('/api/v1/tenant/profile');
        $me->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withHeaders($headers)->withCookie($sessionName, $sessionId)
            ->postJson('/api/v1/auth/logout')->assertOk();

        $this->app['auth']->forgetGuards();
        $after = $this->withHeaders($headers)->withCookie($sessionName, $sessionId)
            ->getJson('/api/v1/tenant/profile');
        $after->assertStatus(401);
    }

    public function test_non_web_clients_still_get_bearer_tokens_and_can_logout(): void
    {
        $res = $this->postJson('/api/v1/auth/login', $this->credentials())
            ->assertOk()
            ->assertJsonPath('auth_mode', 'bearer')
            ->assertJsonPath('token_type', 'Bearer');

        $token = $res->json('access_token');
        $this->assertNotEmpty($token);
        $this->assertSame(1, $this->owner->tokens()->count());

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->getJson('/api/v1/tenant/profile')->assertOk();

        $this->app['auth']->forgetGuards();
        $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();
        $this->assertSame(0, $this->owner->tokens()->count(), 'Logout must revoke the bearer token');
    }

    public function test_unknown_origin_does_not_get_a_cookie_session(): void
    {
        $res = $this->withHeaders(['Origin' => 'https://evil.example', 'Referer' => 'https://evil.example/'])
            ->postJson('/api/v1/auth/login', $this->credentials())->assertOk();

        $this->assertSame('bearer', $res->json('auth_mode'));
        $this->assertEmpty(collect($res->headers->getCookies())->filter(fn ($c) => str_ends_with($c->getName(), '-session')));
    }

    public function test_csrf_cookie_endpoint_sets_xsrf_token_for_web_origin(): void
    {
        $res = $this->withHeaders(['Origin' => self::WEB_ORIGIN, 'Referer' => self::WEB_ORIGIN.'/'])
            ->get('/api/v1/auth/csrf-cookie');

        $res->assertNoContent();
        $this->assertNotNull(collect($res->headers->getCookies())->first(fn ($c) => $c->getName() === 'XSRF-TOKEN'));
    }

    public function test_cors_preflight_allows_credentials_and_xsrf_header(): void
    {
        $res = $this->options('/api/v1/auth/login', [], [
            'Origin' => self::WEB_ORIGIN,
            'Access-Control-Request-Method' => 'POST',
            'Access-Control-Request-Headers' => 'x-xsrf-token,content-type',
        ]);

        $this->assertSame('true', $res->headers->get('Access-Control-Allow-Credentials'));
        $this->assertStringContainsStringIgnoringCase('x-xsrf-token', (string) $res->headers->get('Access-Control-Allow-Headers'));
    }
}
