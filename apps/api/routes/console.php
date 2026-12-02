<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

use Illuminate\Support\Facades\Schedule;

// Suspend marketplace sellers whose commission is overdue; must run daily.
Schedule::command('marketplace:enforce-commissions')->dailyAt('02:00')->withoutOverlapping();
