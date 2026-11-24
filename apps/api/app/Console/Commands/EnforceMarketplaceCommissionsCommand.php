<?php

namespace App\Console\Commands;

use App\Services\WaslatWorshService;
use Illuminate\Console\Command;

class EnforceMarketplaceCommissionsCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'marketplace:enforce-commissions';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Enforce graduated overdue commission policies (Day 3 reminder, Day 7 warning, Day 14 bidding restriction, Day 30 admin review queue)';

    /**
     * Execute the console command.
     */
    public function handle(WaslatWorshService $waslatService): int
    {
        $this->info('Starting Waslat Worsh marketplace commission overdue enforcement cycle...');

        $results = $waslatService->checkAndEnforceOverdueCommissions();

        $this->table(
            ['Metric', 'Count'],
            [
                ['Total Overdue Commissions Checked', $results['total_overdue']],
                ['Escalated to Reminder (Day 3+)', $results['reminders']],
                ['Escalated to Warning (Day 7+)', $results['warnings']],
                ['Restricted New Bidding/Work (Day 14+)', $results['restricted']],
                ['Flagged for Super Admin Review (Day 30+)', $results['admin_review']],
                ['Paused (Receipt Under Review)', $results['paused_under_review']],
            ]
        );

        $this->info('Marketplace commission enforcement completed successfully.');

        return Command::SUCCESS;
    }
}
