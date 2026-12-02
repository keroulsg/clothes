<?php

namespace Tests\Feature;

use App\Models\Tenant;
use App\Support\DocumentNumber;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class DocumentNumberSequenceTest extends TestCase
{
    use RefreshDatabase;

    public function test_document_numbers_are_sequential_and_scoped_per_tenant(): void
    {
        $tenantA = Tenant::create(['code' => 'TEN-SEQ-A', 'name' => 'Seq A', 'plan_tier' => 'starter', 'status' => 'active']);
        $tenantB = Tenant::create(['code' => 'TEN-SEQ-B', 'name' => 'Seq B', 'plan_tier' => 'starter', 'status' => 'active']);

        $a1 = DocumentNumber::next($tenantA->id, 'sales_invoice', 'INV', '20261202');
        $a2 = DocumentNumber::next($tenantA->id, 'sales_invoice', 'INV', '20261202');
        $b1 = DocumentNumber::next($tenantB->id, 'sales_invoice', 'INV', '20261202');
        $other = DocumentNumber::next($tenantA->id, 'purchase_order', 'PO', '20261202');

        $this->assertSame('INV-20261202-0001', $a1);
        $this->assertSame('INV-20261202-0002', $a2);
        $this->assertSame('INV-20261202-0001', $b1, 'Each tenant keeps its own sequence.');
        $this->assertSame('PO-20261202-0001', $other, 'Each document type keeps its own sequence.');
    }
}
