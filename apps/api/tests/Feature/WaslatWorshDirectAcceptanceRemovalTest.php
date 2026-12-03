<?php

namespace Tests\Feature;

use App\Models\Rfq;
use App\Models\Tenant;
use App\Models\User;
use App\Models\WorkshopProfile;
use App\Services\WaslatWorshService;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class WaslatWorshDirectAcceptanceRemovalTest extends TestCase
{
    use RefreshDatabase;

    public function test_accepted_rfq_is_immediately_removed_from_public_website(): void
    {
        $subService = app(\App\Services\SubscriptionUsageService::class);
        $subService->seedDefaultPlans();

        // 1. Setup Requester & Enterprise Provider tenants
        $requesterTenant = Tenant::create([
            'code' => 'TEN-REQ-001',
            'name' => 'Brand Requester Co',
            'plan_tier' => 'starter',
            'status' => 'active',
        ]);

        $enterpriseTenant = Tenant::create([
            'code' => 'TEN-ENT-001',
            'name' => 'Al-Ezz Mega Garment Factory',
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

        $workshop = WorkshopProfile::create([
            'tenant_id' => $enterpriseTenant->id,
            'workshop_name' => 'ورشة القص الآلي المتطور',
            'specialty_type' => 'cutting',
            'daily_capacity_pieces' => 5000,
            'active_machines_count' => 10,
            'phone' => '01000000001',
            'contact_person' => 'مدير التشغيل',
            'is_verified' => true,
        ]);

        // 2. Requester creates and publishes a cutting RFQ
        $rfq = Rfq::create([
            'tenant_id' => $requesterTenant->id,
            'rfq_number' => 'RFQ-VIP-TEST-001',
            'title' => 'طلب قص 2000 تيشرت قطني فاخر',
            'service_type' => 'cutting',
            'specifications' => 'قص باترون ديجيتال',
            'target_quantity' => 2000,
            'expected_delivery_date' => now()->addDays(7)->toDateString(),
            'status' => 'published',
            'published_at' => now(),
            'max_budget_per_piece' => 25.00,
        ]);

        // 3. Verify RFQ appears on public website endpoint
        $publicResBefore = $this->getJson('/api/v1/waslat-worsh/public/rfqs');
        $publicResBefore->assertStatus(200);
        $publicIdsBefore = collect($publicResBefore->json('data'))->pluck('id')->all();
        $this->assertContains($rfq->id, $publicIdsBefore, 'Published RFQ must be visible on the public website before acceptance.');

        // 4. Enterprise factory directly accepts the RFQ via VIP direct accept
        $acceptRes = $this->actingAs($enterpriseUser)
            ->withHeader('X-Tenant-ID', $enterpriseTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/direct-accept", [
                'unit_rate' => 22.50,
                'promised_lead_days' => 5,
                'workshop_id' => $workshop->id,
            ]);

        $acceptRes->assertStatus(200);
        $acceptRes->assertJsonPath('result.status', 'pending_seeker_approval');

        // 5. القبول المباشر وحده لا يرسّي الطلب: يبقى ظاهراً حتى يوافق طالب الخدمة
        $pendingIds = collect($this->getJson('/api/v1/waslat-worsh/public/rfqs')->json('data'))->pluck('id')->all();
        $this->assertContains($rfq->id, $pendingIds, 'Direct accept must wait for the seeker before removing the RFQ.');
        $this->assertSame('published', Rfq::withoutGlobalScopes()->find($rfq->id)->status);

        // 6. طالب الخدمة يوافق عبر مسار قبول العرض المعتاد
        $subService->upgradeSubscription($requesterTenant->id, 'enterprise');
        $requesterUser = User::factory()->create([
            'tenant_id' => $requesterTenant->id,
            'role' => 'company_owner',
            'is_active' => true,
        ]);
        $bidId = $acceptRes->json('result.bid.id');
        $this->actingAs($requesterUser)
            ->withHeader('X-Tenant-ID', $requesterTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/bids/{$bidId}/accept")
            ->assertStatus(200);

        // 7. الآن فقط يُرفع من الموقع ويُرسّى
        $publicResAfter = $this->getJson('/api/v1/waslat-worsh/public/rfqs');
        $publicResAfter->assertStatus(200);
        $publicIdsAfter = collect($publicResAfter->json('data'))->pluck('id')->all();
        $this->assertNotContains($rfq->id, $publicIdsAfter, 'Accepted RFQ must be removed after both parties approve.');

        $rfqFresh = Rfq::withoutGlobalScopes()->find($rfq->id);
        $this->assertEquals('offer_selected', $rfqFresh->status);
        $this->assertNotNull($rfqFresh->awarded_bid_id);
    }

    public function test_requester_can_reject_a_direct_offer_and_rfq_stays_open(): void
    {
        $subService = app(\App\Services\SubscriptionUsageService::class);
        $subService->seedDefaultPlans();

        // 1. Setup Requester & Enterprise Provider tenants
        $requesterTenant = Tenant::create([
            'code' => 'TEN-REQ-001',
            'name' => 'Brand Requester Co',
            'plan_tier' => 'starter',
            'status' => 'active',
        ]);

        $enterpriseTenant = Tenant::create([
            'code' => 'TEN-ENT-001',
            'name' => 'Al-Ezz Mega Garment Factory',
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

        $workshop = WorkshopProfile::create([
            'tenant_id' => $enterpriseTenant->id,
            'workshop_name' => 'ورشة القص الآلي المتطور',
            'specialty_type' => 'cutting',
            'daily_capacity_pieces' => 5000,
            'active_machines_count' => 10,
            'phone' => '01000000001',
            'contact_person' => 'مدير التشغيل',
            'is_verified' => true,
        ]);

        // 2. Requester creates and publishes a cutting RFQ
        $rfq = Rfq::create([
            'tenant_id' => $requesterTenant->id,
            'rfq_number' => 'RFQ-VIP-TEST-001',
            'title' => 'طلب قص 2000 تيشرت قطني فاخر',
            'service_type' => 'cutting',
            'specifications' => 'قص باترون ديجيتال',
            'target_quantity' => 2000,
            'expected_delivery_date' => now()->addDays(7)->toDateString(),
            'status' => 'published',
            'published_at' => now(),
            'max_budget_per_piece' => 25.00,
        ]);

        // 3. Verify RFQ appears on public website endpoint
        $publicResBefore = $this->getJson('/api/v1/waslat-worsh/public/rfqs');
        $publicResBefore->assertStatus(200);
        $publicIdsBefore = collect($publicResBefore->json('data'))->pluck('id')->all();
        $this->assertContains($rfq->id, $publicIdsBefore, 'Published RFQ must be visible on the public website before acceptance.');

        // 4. Enterprise factory directly accepts the RFQ via VIP direct accept
        $acceptRes = $this->actingAs($enterpriseUser)
            ->withHeader('X-Tenant-ID', $enterpriseTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/direct-accept", [
                'unit_rate' => 22.50,
                'promised_lead_days' => 5,
                'workshop_id' => $workshop->id,
            ]);

        $acceptRes->assertStatus(200);
        $acceptRes->assertJsonPath('result.status', 'pending_seeker_approval');

        $subService->upgradeSubscription($requesterTenant->id, 'enterprise');
        $requesterUser = User::factory()->create([
            'tenant_id' => $requesterTenant->id,
            'role' => 'company_owner',
            'is_active' => true,
        ]);
        $bidId = $acceptRes->json('result.bid.id');
        $this->actingAs($requesterUser)
            ->withHeader('X-Tenant-ID', $requesterTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/bids/{$bidId}/reject")
            ->assertStatus(200);

        $this->assertSame('rejected', \App\Models\RfqBid::withoutGlobalScopes()->find($bidId)->status);
        $rfqFresh = Rfq::withoutGlobalScopes()->find($rfq->id);
        $this->assertSame('published', $rfqFresh->status);
        $this->assertNull($rfqFresh->awarded_bid_id);

        // رفض مرتين غير مسموح
        $this->actingAs($requesterUser)
            ->withHeader('X-Tenant-ID', $requesterTenant->id)
            ->postJson("/api/v1/waslat-worsh/rfqs/{$rfq->id}/bids/{$bidId}/reject")
            ->assertStatus(422);
    }
}
