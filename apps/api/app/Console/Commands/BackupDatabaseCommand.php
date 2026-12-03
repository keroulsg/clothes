<?php

namespace App\Console\Commands;

use App\Models\JournalEntry;
use App\Models\SalesOrder;
use App\Models\Tenant;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;

class BackupDatabaseCommand extends Command
{
    protected $signature = 'garmentos:backup 
                            {--destination=local : Backup storage destination: local, s3, or all}
                            {--retention=7 : Number of days of local backups to retain}
                            {--encrypt : Encrypt the backup dump using AES-256-CBC}
                            {--password= : Passphrase for AES-256 encryption}
                            {--skip-media : Skip archiving customer media and uploaded files}
                            {--dry-run : Validate and simulate backup execution without writing}';

    protected $description = 'Generate an audited, checksummed production database backup with metadata and retention policy';

    public function handle(): int
    {
        $backupId = 'BKP-' . gmdate('Ymd-His') . '-' . strtoupper(substr(bin2hex(random_bytes(4)), 0, 6));
        $this->info("==> [{$backupId}] Initiating GarmentOS Cloud Database Backup...");
        Log::info("Initiating database backup {$backupId}", ['backup_id' => $backupId]);

        $connection = config('database.default', 'sqlite');
        $dbConfig = config("database.connections.{$connection}", []);
        $backupDir = storage_path('app/private/backups/database');
        $destination = $this->option('destination');
        if (!in_array($destination, ['local', 's3', 'all'], true)) {
            $this->error("Unsupported backup destination [{$destination}]. Use local, s3, or all.");
            return Command::FAILURE;
        }

        if ($this->option('dry-run')) {
            $this->warn("DRY RUN: Validation passed for connection [{$connection}]. Backup directory: {$backupDir}");
            return Command::SUCCESS;
        }

        if (!is_dir($backupDir)) {
            mkdir($backupDir, 0750, true);
        }

        $timestamp = gmdate('Y-m-d\TH:i:s\Z');
        $extension = match ($connection) { 'pgsql' => 'sql.gz', 'mysql' => 'sql', default => 'sqlite' };
        $dumpFileName = "{$backupId}.{$extension}";
        $partPath = "{$backupDir}/{$dumpFileName}.part";
        $finalDumpPath = "{$backupDir}/{$dumpFileName}";
        $manifestPath = "{$backupDir}/{$backupId}.manifest.json";

        try {
            // Step 1: Dump database into atomic .part file
            $this->comment("Dumping [{$connection}] database into atomic temporary buffer...");
            if ($connection === 'sqlite') {
                $this->dumpSqlite($dbConfig['database'] ?? database_path('database.sqlite'), $partPath);
            } elseif ($connection === 'pgsql') {
                $this->dumpPostgres($dbConfig, $partPath);
            } elseif ($connection === 'mysql') {
                $this->dumpMysql($dbConfig, $partPath);
            } else {
                throw new \RuntimeException("Unsupported database driver for backup: {$connection}");
            }

            // Step 2: Handle optional AES-256 encryption
            $isEncrypted = (bool) $this->option('encrypt');
            if ($isEncrypted) {
                $passphrase = $this->option('password') ?: config('app.key');
                $this->comment("Encrypting backup with AES-256-CBC...");
                $this->encryptFile($partPath, $passphrase);
                $dumpFileName .= '.enc';
                $finalDumpPath .= '.enc';
            }

            // Step 3: Atomic rename from .part to final dump path
            if (!rename($partPath, $finalDumpPath)) {
                throw new \RuntimeException("Unable to atomically finalize backup artifact: {$finalDumpPath}");
            }
            $fileSizeBytes = filesize($finalDumpPath);
            $sha256Checksum = hash_file('sha256', $finalDumpPath);
            if ($fileSizeBytes === false || $fileSizeBytes <= 0 || $sha256Checksum === false) {
                throw new \RuntimeException('Backup artifact is empty or could not be checksummed.');
            }

            // Step 4: Gather business integrity counts for disaster recovery baseline
            $tenantCount = 0;
            $salesOrderCount = 0;
            $journalEntryCount = 0;
            $inventoryItemCount = 0;
            $inventoryTransactionCount = 0;
            $purchaseOrderCount = 0;
            $productionOrderCount = 0;
            $salesInvoiceCount = 0;
            $migrationCount = 0;
            try {
                $tenantCount = Tenant::withoutGlobalScopes()->count();
                $salesOrderCount = SalesOrder::withoutGlobalScopes()->count();
                $journalEntryCount = JournalEntry::withoutGlobalScopes()->count();
                $inventoryItemCount = DB::table('inventory_items')->count();
                $inventoryTransactionCount = DB::table('inventory_transactions')->count();
                $purchaseOrderCount = DB::table('purchase_orders')->count();
                $productionOrderCount = DB::table('production_orders')->count();
                $salesInvoiceCount = DB::table('sales_invoices')->count();
                $migrationCount = DB::table('migrations')->count();
            } catch (\Throwable) {
                // If tables do not exist yet in empty database
            }

            // Step 4.5: Archive Customer Media & Uploaded Files
            $mediaInfo = null;
            if (!$this->option('skip-media') && class_exists('ZipArchive')) {
                $this->comment("Archiving customer media and uploaded files...");
                $mediaInfo = $this->archiveMediaFiles($backupId, $backupDir);
            }

            // Step 5: Generate machine-readable JSON metadata manifest
            $manifest = [
                'backup_id' => $backupId,
                'created_at' => $timestamp,
                'database_driver' => $connection,
                'database_name' => $dbConfig['database'] ?? 'garmentos',
                'dump_file' => $dumpFileName,
                'file_size_bytes' => $fileSizeBytes,
                'sha256' => $sha256Checksum,
                'is_encrypted' => $isEncrypted,
                'schema_version' => $this->getSchemaVersion(),
                'media_archive' => $mediaInfo,
                'integrity_snapshot' => [
                    'tenants_count' => $tenantCount,
                    'sales_orders_count' => $salesOrderCount,
                    'journal_entries_count' => $journalEntryCount,
                    'inventory_items_count' => $inventoryItemCount,
                    'inventory_transactions_count' => $inventoryTransactionCount,
                    'purchase_orders_count' => $purchaseOrderCount,
                    'production_orders_count' => $productionOrderCount,
                    'sales_invoices_count' => $salesInvoiceCount,
                    'migrations_count' => $migrationCount,
                ],
            ];

            $manifestJson = json_encode($manifest, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES);
            if ($manifestJson === false || file_put_contents($manifestPath, $manifestJson, LOCK_EX) === false) {
                throw new \RuntimeException("Unable to write backup manifest: {$manifestPath}");
            }

            $this->info("✓ Dump completed successfully: {$dumpFileName} (" . number_format($fileSizeBytes / 1024, 2) . " KB)");
            $this->info("✓ SHA-256: {$sha256Checksum}");
            $this->info("✓ Manifest generated: {$manifestPath}");

            // Step 6: Offsite Sync to S3 if requested
            if (in_array($destination, ['s3', 'all'], true)) {
                $this->syncToOffsiteStorage($finalDumpPath, $dumpFileName, $manifestPath, "{$backupId}.manifest.json");
                if ($mediaInfo !== null) {
                    $this->syncMediaToOffsiteStorage("{$backupDir}/{$mediaInfo['file']}", $mediaInfo['file']);
                }
            }

            // Step 7: Apply local retention policy
            $retentionDays = max(1, (int) $this->option('retention'));
            $this->applyRetentionPolicy($backupDir, $retentionDays);

            Log::info("Database backup {$backupId} completed successfully", [
                'backup_id' => $backupId,
                'file' => $dumpFileName,
                'size' => $fileSizeBytes,
                'sha256' => $sha256Checksum,
            ]);

            return Command::SUCCESS;
        } catch (\Throwable $e) {
            if (file_exists($partPath)) {
                @unlink($partPath);
            }
            $this->error("Backup failed: " . $e->getMessage());
            Log::error("Database backup {$backupId} failed: " . $e->getMessage(), [
                'backup_id' => $backupId,
                'exception' => $e,
            ]);
            return Command::FAILURE;
        }
    }

    private function dumpSqlite(string $dbPath, string $targetPart): void
    {
        $normalizedTarget = str_replace('\\', '/', $targetPart);
        $escapedTarget = str_replace("'", "''", $normalizedTarget);

        if ($dbPath === ':memory:') {
            // Handle in-memory SQLite under testing (bypassing "cannot VACUUM from within a transaction")
            $sourcePdo = \Illuminate\Support\Facades\DB::connection()->getPdo();
            $targetPdo = new \PDO("sqlite:{$targetPart}");
            $targetPdo->setAttribute(\PDO::ATTR_ERRMODE, \PDO::ERRMODE_EXCEPTION);

            $tables = $sourcePdo->query("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")->fetchAll(\PDO::FETCH_ASSOC);
            foreach ($tables as $t) {
                if (empty($t['sql'])) continue;
                $targetPdo->exec($t['sql']);
                $tableName = $t['name'];
                $rows = $sourcePdo->query("SELECT * FROM \"{$tableName}\"")->fetchAll(\PDO::FETCH_ASSOC);
                if (!empty($rows)) {
                    $cols = array_keys($rows[0]);
                    $placeholders = implode(',', array_fill(0, count($cols), '?'));
                    $colNames = implode(',', array_map(fn($c) => "\"{$c}\"", $cols));
                    $stmt = $targetPdo->prepare("INSERT INTO \"{$tableName}\" ({$colNames}) VALUES ({$placeholders})");
                    foreach ($rows as $row) {
                        $stmt->execute(array_values($row));
                    }
                }
            }
            return;
        }

        if (!file_exists($dbPath)) {
            throw new \RuntimeException("SQLite database file not found at: {$dbPath}");
        }

        // Open read-only connection to run VACUUM INTO for consistent snapshot
        try {
            $pdo = new \PDO("sqlite:{$dbPath}");
            $pdo->setAttribute(\PDO::ATTR_ERRMODE, \PDO::ERRMODE_EXCEPTION);
            $pdo->exec("VACUUM INTO '{$escapedTarget}'");
        } catch (\Throwable $e) {
            // A raw file copy can capture an inconsistent live SQLite database; fail closed instead.
            throw new \RuntimeException('SQLite consistent snapshot failed; refusing an unsafe file-copy fallback: ' . $e->getMessage(), previous: $e);
        }
    }

    private function dumpPostgres(array $config, string $targetPart): void
    {
        $host = $config['host'] ?? '127.0.0.1';
        $port = $config['port'] ?? 5432;
        $database = $config['database'] ?? 'garmentos';
        $username = $config['username'] ?? 'postgres';
        $password = $config['password'] ?? '';

        putenv("PGPASSWORD={$password}");

        $cmd = sprintf(
            'pg_dump -h %s -p %s -U %s -d %s -Z 6 -Fc -f %s 2>&1',
            escapeshellarg($host),
            escapeshellarg((string)$port),
            escapeshellarg($username),
            escapeshellarg($database),
            escapeshellarg($targetPart)
        );

        exec($cmd, $output, $returnCode);
        putenv("PGPASSWORD");

        if ($returnCode !== 0) {
            throw new \RuntimeException("pg_dump failed with exit code {$returnCode}: " . implode("\n", $output));
        }
    }


    private function dumpMysql(array $config, string $targetPart): void
    {
        $host = $config['host'] ?? '127.0.0.1';
        $port = $config['port'] ?? 3306;
        $database = $config['database'] ?? '';
        $username = $config['username'] ?? '';
        $password = $config['password'] ?? '';

        if ($database === '' || $username === '') {
            throw new \RuntimeException('MySQL backup requires a configured database and username.');
        }

        // MYSQL_PWD keeps credentials out of the process argument list.
        putenv("MYSQL_PWD={$password}");
        $stderrPath = $targetPart . '.stderr';
        $cmd = sprintf(
            'mysqldump --host=%s --port=%s --user=%s --single-transaction --quick --routines --triggers --events --hex-blob --no-tablespaces --default-character-set=utf8mb4 %s > %s 2> %s',
            escapeshellarg($host),
            escapeshellarg((string) $port),
            escapeshellarg($username),
            escapeshellarg($database),
            escapeshellarg($targetPart),
            escapeshellarg($stderrPath)
        );

        exec($cmd, $output, $returnCode);
        putenv('MYSQL_PWD');

        $errorOutput = is_file($stderrPath) ? trim((string) file_get_contents($stderrPath)) : '';
        if (is_file($stderrPath)) {
            @unlink($stderrPath);
        }

        if ($returnCode !== 0) {
            throw new \RuntimeException("mysqldump failed with exit code {$returnCode}: {$errorOutput}");
        }

        if (!is_file($targetPart) || filesize($targetPart) === 0) {
            throw new \RuntimeException('mysqldump completed without producing a non-empty backup artifact.');
        }
    }

    private function encryptFile(string $filePath, string $passphrase): void
    {
        $cipher = 'aes-256-cbc';
        $ivlen = openssl_cipher_iv_length($cipher);
        $iv = openssl_random_pseudo_bytes($ivlen);
        if ($iv === false) {
            throw new \RuntimeException('Unable to generate a secure encryption IV.');
        }

        $key = hash('sha256', $passphrase, true);
        $plaintext = file_get_contents($filePath);
        if ($plaintext === false) {
            throw new \RuntimeException('Unable to read backup artifact for encryption.');
        }

        $ciphertext = openssl_encrypt($plaintext, $cipher, $key, OPENSSL_RAW_DATA, $iv);
        if ($ciphertext === false) {
            throw new \RuntimeException('Backup encryption failed.');
        }

        // Prepend IV to ciphertext; the manifest checksums the finalized encrypted artifact.
        if (file_put_contents($filePath, $iv . $ciphertext, LOCK_EX) === false) {
            throw new \RuntimeException('Unable to write encrypted backup artifact.');
        }
    }

    private function syncToOffsiteStorage(string $dumpPath, string $dumpName, string $manifestPath, string $manifestName): void
    {
        $this->comment("Uploading backup to offsite S3-compatible storage...");
        try {
            $s3Disk = Storage::disk('s3');
            $stream = fopen($dumpPath, 'r');
            if ($stream === false) {
                throw new \RuntimeException('Unable to open the completed backup artifact for offsite upload.');
            }
            try {
                $dumpUploaded = $s3Disk->put("backups/database/{$dumpName}", $stream);
            } finally {
                fclose($stream);
            }
            $manifestContents = file_get_contents($manifestPath);
            if ($manifestContents === false) {
                throw new \RuntimeException('Unable to read the backup manifest for offsite upload.');
            }
            $manifestUploaded = $s3Disk->put("backups/database/{$manifestName}", $manifestContents);
            if ($dumpUploaded !== true || $manifestUploaded !== true) {
                throw new \RuntimeException('S3-compatible storage returned false while uploading the backup or manifest.');
            }
            $this->info("✓ Offsite S3 upload completed.");
        } catch (\Throwable $e) {
            // An explicitly requested offsite backup is a required destination, not a best-effort hint.
            // Fail the command so operators cannot mistake a local-only artifact for a verified offsite copy.
            Log::error("Required offsite backup upload failed: " . $e->getMessage(), [
                'backup_id' => basename($manifestName, '.manifest.json'),
                'exception' => $e,
            ]);
            throw new \RuntimeException(
                "Offsite backup upload failed; the requested S3/all backup is incomplete: " . $e->getMessage(),
                previous: $e
            );
        }
    }

    private function applyRetentionPolicy(string $backupDir, int $retentionDays): void
    {
        $cutoff = time() - ($retentionDays * 86400);
        $files = glob("{$backupDir}/BKP-*");

        // Group artifacts by backup id so a dump is never pruned apart from its
        // manifest, media archive or encrypted sibling. A backup is only expired
        // when every artifact belonging to it is older than the cutoff.
        $groups = [];
        foreach ($files as $file) {
            if (!is_file($file)) {
                continue;
            }
            $name = basename($file);
            if (!preg_match('/^(BKP-\d{8}-\d{6}-[A-F0-9]{6})/', $name, $m)) {
                continue;
            }
            $groups[$m[1]][] = $file;
        }

        $deletedCount = 0;
        $prunedBackups = 0;
        foreach ($groups as $artifacts) {
            $newest = 0;
            foreach ($artifacts as $file) {
                $mtime = @filemtime($file);
                if ($mtime !== false && $mtime > $newest) {
                    $newest = $mtime;
                }
            }
            if ($newest === 0 || $newest >= $cutoff) {
                continue;
            }
            $removed = 0;
            foreach ($artifacts as $file) {
                if (@unlink($file)) {
                    $removed++;
                }
            }
            if ($removed > 0) {
                $prunedBackups++;
                $deletedCount += $removed;
            }
        }

        if ($deletedCount > 0) {
            $this->info("Retention cleanup: Pruned {$deletedCount} artifact(s) from {$prunedBackups} backup(s) older than {$retentionDays} day(s).");
        }
    }

    private function archiveMediaFiles(string $backupId, string $backupDir): ?array
    {
        $zipFileName = "{$backupId}.media.zip";
        $zipPath = "{$backupDir}/{$zipFileName}";
        $partZipPath = "{$backupDir}/{$zipFileName}.part";

        $publicStorage = storage_path('app/public');
        $privateReceipts = storage_path('app/private/marketplace_receipts');

        $zip = new \ZipArchive();
        if ($zip->open($partZipPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            $this->warn("Unable to create media zip archive at {$partZipPath}");
            return null;
        }

        $fileCount = 0;
        $uncompressedBytes = 0;

        $directories = [
            'public' => $publicStorage,
            'private/marketplace_receipts' => $privateReceipts,
            // إيصالات التحويل المرفوعة من المتجر العام (تُخزن تحت القرص الخاص في private/receipts)
            'private/receipts' => storage_path('app/private/private/receipts'),
        ];

        foreach ($directories as $prefix => $dir) {
            if (!is_dir($dir)) {
                continue;
            }
            $iterator = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($dir, \RecursiveDirectoryIterator::SKIP_DOTS),
                \RecursiveIteratorIterator::SELF_FIRST
            );

            foreach ($iterator as $item) {
                if ($item->isFile()) {
                    $filePath = $item->getRealPath();
                    $relativePath = $prefix . '/' . ltrim(str_replace('\\', '/', substr($filePath, strlen($dir))), '/');
                    $zip->addFile($filePath, $relativePath);
                    $fileCount++;
                    $uncompressedBytes += $item->getSize();
                }
            }
        }

        $zip->close();

        if (!file_exists($partZipPath) || !rename($partZipPath, $zipPath)) {
            $this->warn("Failed to finalize media zip archive at {$zipPath}");
            return null;
        }

        $zipSize = filesize($zipPath);
        $zipSha256 = hash_file('sha256', $zipPath);

        $this->info("✓ Customer media archived: {$zipFileName} (" . number_format($zipSize / 1024, 2) . " KB, {$fileCount} files)");
        $this->info("✓ Media SHA-256: {$zipSha256}");

        return [
            'file' => $zipFileName,
            'file_size_bytes' => $zipSize,
            'sha256' => $zipSha256,
            'total_files_count' => $fileCount,
            'uncompressed_bytes' => $uncompressedBytes,
        ];
    }

    private function syncMediaToOffsiteStorage(string $mediaZipPath, string $mediaZipName): void
    {
        $this->comment("Uploading media archive to offsite S3-compatible storage...");
        try {
            $s3Disk = Storage::disk('s3');
            $s3MediaPath = "backups/database/{$mediaZipName}";

            $mediaStream = fopen($mediaZipPath, 'r');
            if ($mediaStream === false) {
                throw new \RuntimeException("Unable to open media zip stream for S3 upload: {$mediaZipPath}");
            }
            $mediaUploaded = $s3Disk->put($s3MediaPath, $mediaStream);
            if (is_resource($mediaStream)) {
                fclose($mediaStream);
            }
            if ($mediaUploaded !== true) {
                throw new \RuntimeException('S3-compatible storage returned false while uploading the media archive.');
            }
            $this->info("✓ Offsite media sync verified: s3://{$s3MediaPath}");
        } catch (\Throwable $e) {
            Log::error('Required offsite media backup upload failed: ' . $e->getMessage(), ['exception' => $e]);
            throw new \RuntimeException('Offsite media backup upload failed: ' . $e->getMessage(), previous: $e);
        }
    }

    private function getSchemaVersion(): string
    {
        try {
            $latest = DB::table('migrations')->latest('id')->value('migration');
            return $latest ?: 'none';
        } catch (\Throwable) {
            return 'unversioned';
        }
    }
}

