<?php

namespace Tests\Feature;

use App\Models\JobOrder;
use App\Models\Rfq;
use App\Models\Tenant;
use App\Models\User;
use App\Models\WorkshopProfile;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WaslatWorshDirectAcceptBudgetTest extends TestCase
{
    use RefreshDatabase;

    private function scenario(float $maxBudget): array
    {
        $subService = app(\App\Services\SubscriptionUsageService::class);
        $subService->seedDefaultPlans();

        $requesterTenant = Tenant::create([
            'code' => 'TEN-REQ-BUD',
            'name' => 'Budget Requester Co',
            'plan_tier' => 'starter',
            'status' => 'active',
        ]);

        $enterpriseTenant = Tenant::create([
            'code' => 'TEN-ENT-BUD',
            'name' => 'Enterprise Factory Co',
            'tenant_type' => 'factory',
            'plan_tier' => 'enterprise',
            'status' => 'active',
        ]);
        $subService->upgradeSubscription($enterpriseTenant->id, 'enterprise');

        $enterpriseUser = User::factory()->create([
            'tenant_id' => $enterpriseTenant->id,
            'role' => 'company_owner',
            'is_active' => true,
        ]);

        WorkshopProfile::create([
            'tenant_id' => $enterpriseTenant->id,
            'workshop_name' => 'ورشة القبول المباشر',
            'specialty_type' => 'cutting',
            'daily_capacity_pieces' => 3000,
            'active_machines_count' => 8,
            'phone' => '01000000002',
            'contact_person' => 'مدير التشغيل',
            'is_verified' => true,
        ]);

        $rfq = Rfq::create([
            'tenant_id' => $requesterTenant->id,
            'rfq_number' => 'RFQ-BUD-001',
            'title' => 'طلب قص بميزانية محددة',
            'service_type' => 'cutting',
            'specifications' => 'قص باترون',
            'target_quantity' => 1000,
            'expected_delivery_date' => now()->addDays(7)->toDateString(),
            'status' => 'published',
            'published_at' => now(),
            'max_budget_per_piece' => $maxBudget,
        ]);

        return [$requesterTenant, $enterpriseTenant, $enterpriseUser, $rfq];
    }

    public function test_direct_accept_cannot_exceed_the_seekers_stated_budget(): void
    {
        [$requesterTenant, $enterpriseTenant, $enterpriseUser, $rfq] = $this->scenario(25.00);

        $res = $this->actingAs($enterpriseUser)
            ->withHeader('X-Tenant-ID', $enterpriseTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/direct-accept", [
                'unit_rate' => 40.00,
                'promised_lead_days' => 5,
            ]);

        $res->assertStatus(422);

        $fresh = Rfq::withoutGlobalScopes()->find($rfq->id);
        $this->assertSame('published', $fresh->status, 'An over-budget direct accept must not award the RFQ.');
        $this->assertNull($fresh->awarded_bid_id);
        $this->assertSame(0, JobOrder::withoutGlobalScopes()->where('tenant_id', $enterpriseTenant->id)->count());
        $this->assertSame(0, JobOrder::withoutGlobalScopes()->where('tenant_id', $requesterTenant->id)->count());
    }

    public function test_direct_accept_within_budget_waits_for_the_seeker_then_awards(): void
    {
        [$requesterTenant, $enterpriseTenant, $enterpriseUser, $rfq] = $this->scenario(25.00);

        $res = $this->actingAs($enterpriseUser)
            ->withHeader('X-Tenant-ID', $enterpriseTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/direct-accept", [
                'unit_rate' => 22.50,
                'promised_lead_days' => 5,
            ]);

        $res->assertStatus(200);
        $res->assertJsonPath('result.status', 'pending_seeker_approval');

        $fresh = Rfq::withoutGlobalScopes()->find($rfq->id);
        $this->assertSame('published', $fresh->status, 'Provider acceptance alone must not award the RFQ.');
        $this->assertNull($fresh->awarded_bid_id);
        $this->assertSame(0, JobOrder::withoutGlobalScopes()->where('tenant_id', $enterpriseTenant->id)->count());
        $this->assertSame(0, JobOrder::withoutGlobalScopes()->where('tenant_id', $requesterTenant->id)->count());

        $bidId = $res->json('result.bid.id');
        $this->assertTrue((bool) \App\Models\RfqBid::find($bidId)->is_direct_offer);

        app(\App\Services\SubscriptionUsageService::class)->upgradeSubscription($requesterTenant->id, 'enterprise');
        $seeker = User::factory()->create([
            'tenant_id' => $requesterTenant->id,
            'role' => 'company_owner',
            'is_active' => true,
        ]);
        $this->actingAs($seeker)
            ->withHeader('X-Tenant-ID', $requesterTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/bids/{$bidId}/accept")
            ->assertStatus(200);

        $fresh = Rfq::withoutGlobalScopes()->find($rfq->id);
        $this->assertSame('offer_selected', $fresh->status);
        $this->assertNotNull($fresh->awarded_bid_id);
        $this->assertSame(1, JobOrder::withoutGlobalScopes()->where('tenant_id', $enterpriseTenant->id)->count());
        $this->assertSame(1, JobOrder::withoutGlobalScopes()->where('tenant_id', $requesterTenant->id)->count());
    }
}
