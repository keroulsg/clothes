<?php

namespace App\Support;

/**
 * Collision-resistant suffix for human-readable document numbers.
 * Replaces rand(100, 9999), which collides within a month at modest volume.
 * (A true gap-free per-tenant sequence needs a counters table; see the report.)
 */
class DocumentSuffix
{
    public static function make(int $bytes = 3): string
    {
        return strtoupper(bin2hex(random_bytes($bytes)));
    }
}
