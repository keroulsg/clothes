<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

use Illuminate\Support\Facades\Schedule;

// Suspend marketplace sellers whose commission is overdue; must run daily.
Schedule::command('marketplace:enforce-commissions')->dailyAt('02:00')->withoutOverlapping();

// Nightly backup (database + customer media). BACKUP_DESTINATION=local|s3|all (use "all" in production so a copy leaves this server).
Schedule::command('garmentos:backup', [
    '--destination=' . env('BACKUP_DESTINATION', 'local'),
    '--retention=' . env('BACKUP_RETENTION_DAYS', 14),
])->dailyAt('01:30')->withoutOverlapping()->onOneServer();
