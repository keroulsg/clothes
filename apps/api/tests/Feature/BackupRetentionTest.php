<?php

namespace Tests\Feature;

use App\Console\Commands\BackupDatabaseCommand;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class BackupRetentionTest extends TestCase
{
    use RefreshDatabase;

    private function prune(string $dir, int $days): void
    {
        $command = new BackupDatabaseCommand();
        $command->setOutput(new \Illuminate\Console\OutputStyle(
            new \Symfony\Component\Console\Input\ArrayInput([]),
            new \Symfony\Component\Console\Output\NullOutput()
        ));
        $method = new \ReflectionMethod($command, 'applyRetentionPolicy');
        $method->setAccessible(true);
        $method->invoke($command, $dir, $days);
    }

    public function test_retention_prunes_an_entire_backup_group_and_keeps_a_mixed_age_group(): void
    {
        $dir = sys_get_temp_dir() . '/bkp-retention-' . bin2hex(random_bytes(4));
        mkdir($dir, 0750, true);

        $old = 'BKP-20200101-000000-AAAAAA';
        $mixed = 'BKP-20200101-000001-BBBBBB';
        $fresh = 'BKP-' . gmdate('Ymd-His') . '-CCCCCC';

        $oldFiles = ["{$dir}/{$old}.sqlite", "{$dir}/{$old}.manifest.json", "{$dir}/{$old}.media.zip"];
        foreach ($oldFiles as $f) {
            file_put_contents($f, 'x');
            touch($f, time() - 30 * 86400);
        }

        // A group where one artifact is recent: nothing in it may be pruned.
        $mixedFiles = ["{$dir}/{$mixed}.sqlite", "{$dir}/{$mixed}.manifest.json"];
        file_put_contents($mixedFiles[0], 'x');
        touch($mixedFiles[0], time() - 30 * 86400);
        file_put_contents($mixedFiles[1], 'x');
        touch($mixedFiles[1], time() - 60);

        $freshFiles = ["{$dir}/{$fresh}.sqlite", "{$dir}/{$fresh}.manifest.json"];
        foreach ($freshFiles as $f) {
            file_put_contents($f, 'x');
        }

        $this->prune($dir, 7);

        foreach ($oldFiles as $f) {
            $this->assertFileDoesNotExist($f, 'Expired backup artifacts must be removed together.');
        }
        foreach (array_merge($mixedFiles, $freshFiles) as $f) {
            $this->assertFileExists($f, 'A backup with any artifact inside the retention window must be kept whole.');
        }

        foreach (array_merge($oldFiles, $mixedFiles, $freshFiles) as $f) {
            @unlink($f);
        }
        @rmdir($dir);
    }
}
