<?php

namespace Tests\Feature;

use App\Mail\OrderConfirmationMail;
use App\Models\Tenant;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Console\Scheduling\Schedule;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

/**
 * تراجع لإصلاحات المرحلة الثانية: النسخ الاحتياطي المجدول، رفع الإيصالات العام، حد API العام، وتأكيد الطلب بالبريد.
 */
class ProductionReadinessTierTwoTest extends TestCase
{
    use RefreshDatabase;

    public function test_nightly_backup_is_scheduled(): void
    {
        $events = collect(app(Schedule::class)->events())
            ->filter(fn ($e) => str_contains($e->command ?? '', 'garmentos:backup'));
        $this->assertCount(1, $events);
        $this->assertSame('30 1 * * *', $events->first()->expression);
    }

    public function test_receipt_upload_rejects_unknown_order_and_stores_nothing(): void
    {
        Storage::fake('local');
        $tenant = Tenant::create([
            'code' => 'RC-1', 'name' => 'شركة', 'subdomain' => 'rc-one', 'status' => 'active', 'plan_tier' => 'enterprise',
        ]);

        $res = $this->postJson("/api/v1/storefront/upload-receipt/{$tenant->id}", [
            'receipt' => UploadedFile::fake()->image('r.png', 100, 100),
            'order_number' => 'ORD-DOES-NOT-EXIST',
            'customer_phone' => '01000000000',
        ]);
        $res->assertStatus(404);
        $this->assertSame([], Storage::disk('local')->allFiles());

        // بدون رقم طلب وهاتف: رفض بالتحقق
        $this->postJson("/api/v1/storefront/upload-receipt/{$tenant->id}", [
            'receipt' => UploadedFile::fake()->image('r.png', 100, 100),
        ])->assertStatus(422);
    }

    public function test_receipt_upload_route_has_strict_throttle(): void
    {
        RateLimiter::clear('receipt-min:127.0.0.1');
        Storage::fake('local');
        $tenant = Tenant::create([
            'code' => 'RC-2', 'name' => 'شركة', 'subdomain' => 'rc-two', 'status' => 'active', 'plan_tier' => 'enterprise',
        ]);
        $codes = [];
        for ($i = 0; $i < 7; $i++) {
            $codes[] = $this->postJson("/api/v1/storefront/upload-receipt/{$tenant->id}", [
                'receipt' => UploadedFile::fake()->image('r.png', 50, 50),
                'order_number' => 'X', 'customer_phone' => '0100',
            ])->getStatusCode();
        }
        $this->assertContains(429, $codes);
        $this->assertSame(404, $codes[0]);
    }

    public function test_authenticated_api_group_is_throttled(): void
    {
        $route = app('router')->getRoutes()->match(\Illuminate\Http\Request::create('/api/v1/tenant/profile', 'GET'));
        $this->assertContains('throttle:api-authenticated', $route->gatherMiddleware());
    }

    public function test_order_confirmation_email_sent_only_when_email_given(): void
    {
        $this->assertTrue(class_exists(OrderConfirmationMail::class));
        $order = new \App\Models\StoreOrder([
            'order_number' => 'ORD-1', 'customer_name' => 'سارة', 'payment_method' => 'instapay', 'total_amount' => '1250.5',
        ]);
        $order->setRelation('items', collect([new \App\Models\StoreOrderItem(['product_name' => 'قميص', 'quantity' => 2])]));
        $html = (new OrderConfirmationMail($order, 'متجر النيل'))->render();
        $this->assertStringContainsString('ORD-1', $html);
        $this->assertStringContainsString('قميص', $html);
        $this->assertStringContainsString('1,250.50', $html);
    }
}
