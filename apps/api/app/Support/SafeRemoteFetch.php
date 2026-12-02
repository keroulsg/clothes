<?php

namespace App\Support;

use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * جالب محتوى خارجي آمن (SSRF-safe).
 *
 * يسمح فقط بعناوين http/https العامة، يرفض العناوين الداخلية والمحجوزة،
 * يتحقق من شهادة SSL، ويقيد الحجم وعدد التحويلات.
 */
class SafeRemoteFetch
{
    /** أقصى حجم مسموح للجسم (8 ميجابايت). */
    public const MAX_BYTES = 8 * 1024 * 1024;

    /** أقصى عدد تحويلات نتبعها يدوياً (كل تحويلة يُعاد فحصها). */
    private const MAX_REDIRECTS = 3;

    private const USER_AGENT = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

    /**
     * يجلب الرابط بعد التحقق منه، ويتبع التحويلات مع إعادة الفحص في كل خطوة.
     *
     * @return array{content:string,mime:string,url:string}
     *
     * @throws RuntimeException
     */
    public static function fetch(string $url, int $timeout = 20, int $maxBytes = self::MAX_BYTES): array
    {
        $current = trim($url);

        for ($hop = 0; $hop <= self::MAX_REDIRECTS; $hop++) {
            self::assertPublicHttpUrl($current);

            $response = Http::withHeaders(['User-Agent' => self::USER_AGENT])
                ->withOptions([
                    'verify' => true,
                    'allow_redirects' => false,
                    'timeout' => $timeout,
                    'connect_timeout' => 10,
                    'on_headers' => function ($response) use ($maxBytes) {
                        $length = $response->getHeaderLine('Content-Length');
                        if ($length !== '' && (int) $length > $maxBytes) {
                            throw new RuntimeException('الملف أكبر من الحد المسموح.');
                        }
                    },
                ])
                ->get($current);

            if ($response->redirect()) {
                $location = $response->header('Location');
                if (!$location) {
                    throw new RuntimeException('تحويل غير صالح من الرابط المقدم.');
                }
                $current = self::absoluteUrl($current, $location);
                continue;
            }

            if (!$response->successful()) {
                throw new RuntimeException('تعذر تحميل المحتوى من الرابط (رمز الاستجابة: ' . $response->status() . ').');
            }

            $body = $response->body();
            if (strlen($body) > $maxBytes) {
                throw new RuntimeException('الملف أكبر من الحد المسموح.');
            }

            return [
                'content' => $body,
                'mime' => self::detectMime($body),
                'url' => $current,
            ];
        }

        throw new RuntimeException('عدد التحويلات تجاوز الحد المسموح.');
    }

    /**
     * يتحقق أن الرابط مطلق، من نوع http/https، ومضيفه يشير إلى عنوان عام فقط.
     *
     * @throws RuntimeException
     */
    public static function assertPublicHttpUrl(string $url): void
    {
        $parts = parse_url($url);
        if (!$parts || empty($parts['scheme']) || empty($parts['host'])) {
            throw new RuntimeException('الرابط غير صالح.');
        }

        $scheme = strtolower($parts['scheme']);
        if (!in_array($scheme, ['http', 'https'], true)) {
            throw new RuntimeException('يُسمح فقط بروابط http أو https.');
        }

        if (isset($parts['user']) || isset($parts['pass'])) {
            throw new RuntimeException('الرابط غير صالح.');
        }

        $host = $parts['host'];
        if (str_starts_with($host, '[') && str_ends_with($host, ']')) {
            $host = substr($host, 1, -1);
        }
        $host = rtrim($host, '.');

        foreach (self::resolveHost($host) as $ip) {
            if (!self::isPublicIp($ip)) {
                throw new RuntimeException('الرابط يشير إلى عنوان شبكة داخلي وغير مسموح.');
            }
        }
    }

    /**
     * @return string[]
     */
    public static function resolveHost(string $host): array
    {
        if (filter_var($host, FILTER_VALIDATE_IP)) {
            return [$host];
        }

        $ips = [];
        $v4 = @gethostbynamel($host);
        if (is_array($v4)) {
            $ips = $v4;
        }

        $records = @dns_get_record($host, DNS_AAAA);
        if (is_array($records)) {
            foreach ($records as $record) {
                if (!empty($record['ipv6'])) {
                    $ips[] = $record['ipv6'];
                }
            }
        }

        if (empty($ips)) {
            throw new RuntimeException('تعذر تحويل اسم النطاق في الرابط.');
        }

        return array_values(array_unique($ips));
    }

    public static function isPublicIp(string $ip): bool
    {
        if (!filter_var($ip, FILTER_VALIDATE_IP)) {
            return false;
        }

        // يرفض النطاقات الخاصة والمحجوزة (10/8، 172.16/12، 192.168/16، 127/8، 169.254/16، ::1، fc00::/7 ...)
        if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
            return false;
        }

        // عناوين إضافية لا يغطيها الفلتر (CGNAT، ربط IPv4 في IPv6)
        $packed = @inet_pton($ip);
        if ($packed === false) {
            return false;
        }

        if (strlen($packed) === 16) {
            // ::ffff:10.0.0.1
            if (substr($packed, 0, 12) === str_repeat("\0", 10) . "\xff\xff") {
                return self::isPublicIp(inet_ntop(substr($packed, 12)));
            }
            return true;
        }

        $long = ip2long($ip);
        if ($long === false) {
            return false;
        }
        $long = $long < 0 ? $long + 4294967296 : $long;

        // 100.64.0.0/10 (CGNAT)
        if ($long >= ip2long('100.64.0.0') && $long <= ip2long('100.127.255.255')) {
            return false;
        }

        return true;
    }

    public static function detectMime(string $content): string
    {
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = $finfo->buffer($content);

        return is_string($mime) ? strtolower(trim(explode(';', $mime)[0])) : 'application/octet-stream';
    }

    private static function absoluteUrl(string $base, string $location): string
    {
        if (preg_match('#^https?://#i', $location)) {
            return $location;
        }

        $parts = parse_url($base);
        if (!$parts || empty($parts['scheme']) || empty($parts['host'])) {
            throw new RuntimeException('تحويل غير صالح من الرابط المقدم.');
        }

        $origin = $parts['scheme'] . '://' . $parts['host'] . (isset($parts['port']) ? ':' . $parts['port'] : '');

        if (str_starts_with($location, '//')) {
            return $parts['scheme'] . ':' . $location;
        }

        if (str_starts_with($location, '/')) {
            return $origin . $location;
        }

        $dir = isset($parts['path']) ? rtrim(dirname($parts['path']), '/') : '';

        return $origin . ($dir === '' ? '' : $dir) . '/' . $location;
    }
}
