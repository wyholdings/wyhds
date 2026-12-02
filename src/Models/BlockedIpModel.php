<?php

namespace App\Models;

use App\Database;
use PDO;

class BlockedIpModel
{
    private PDO $db;

    public function __construct()
    {
        $this->db = Database::getInstance()->getConnection();
        $this->createTableIfNotExists();
    }

    public function isBlocked(string $ip): bool
    {
        if ($ip === '') {
            return false;
        }

        if ($this->isExceptedIp($ip)) {
            return false;
        }

        $this->cleanupExpired();

        $stmt = $this->db->prepare("
            SELECT blocked_until
            FROM blocked_ips
            WHERE ip = :ip
            ORDER BY blocked_until DESC
            LIMIT 1
        ");
        $stmt->execute(['ip' => $ip]);
        $blockedUntil = $stmt->fetchColumn();
        if (!$blockedUntil) {
            return false;
        }

        return strtotime((string)$blockedUntil) > time();
    }

    public function blockIfNotBlocked(string $ip, int $blockMinutes, string $reason = ''): void
    {
        if ($ip === '') {
            return;
        }

        if ($this->isExceptedIp($ip)) {
            return;
        }

        if ($this->isBlocked($ip)) {
            return;
        }

        $blockMinutes = max(1, (int)$blockMinutes);
        $stmt = $this->db->prepare("
            INSERT INTO blocked_ips (ip, reason, blocked_until)
            VALUES (:ip, :reason, DATE_ADD(NOW(), INTERVAL {$blockMinutes} MINUTE))
        ");
        $stmt->execute([
            'ip'     => $ip,
            'reason' => $reason,
        ]);
    }

    public function recordSecurity404(string $ip, int $windowMinutes, int $threshold, int $blockMinutes): void
    {
        $windowMinutes = max(1, $windowMinutes);
        $threshold = max(1, $threshold);

        $this->db->exec("
            CREATE TABLE IF NOT EXISTS security_404_events (
                ip VARCHAR(45) NOT NULL,
                occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_occurred_at (occurred_at),
                INDEX idx_ip_occurred_at (ip, occurred_at)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
        ");
        $this->db->exec("DELETE FROM security_404_events WHERE occurred_at < NOW() - INTERVAL {$windowMinutes} MINUTE");
        $stmt = $this->db->prepare("INSERT INTO security_404_events (ip) VALUES (:ip)");
        $stmt->execute(['ip' => $ip]);

        $stmt = $this->db->prepare("
            SELECT
                (SELECT COUNT(*) FROM security_404_events
                 WHERE ip = :security_ip AND occurred_at >= NOW() - INTERVAL {$windowMinutes} MINUTE)
                +
                (SELECT COUNT(*) FROM visitor_logs
                 WHERE ip = :visitor_ip AND status_code = 404
                   AND visited_at >= NOW() - INTERVAL {$windowMinutes} MINUTE)
        ");
        $stmt->execute(['security_ip' => $ip, 'visitor_ip' => $ip]);
        if ((int)$stmt->fetchColumn() >= $threshold) {
            $this->blockIfNotBlocked($ip, $blockMinutes, "Auto block: {$threshold}+ 404s in {$windowMinutes}m");
        }
    }

    private function cleanupExpired(): void
    {
        $this->db->exec("DELETE FROM blocked_ips WHERE blocked_until <= NOW()");
    }

    private function isExceptedIp(string $ip): bool
    {
        if ($ip === '') {
            return false;
        }

        return in_array($ip, $this->getExceptedIps(), true);
    }

    private function getExceptedIps(): array
    {
        $raw = (string)($_ENV['BLOCK_IP_EXCEPTIONS'] ?? $_ENV['BLOCK_IP_ALLOWLIST'] ?? '');
        if ($raw === '') {
            return [];
        }

        $ips = array_map('trim', explode(',', $raw));
        $ips = array_filter($ips, static fn ($candidate) => $candidate !== '');

        return array_values(array_filter($ips, static fn ($candidate) => (bool)filter_var($candidate, FILTER_VALIDATE_IP)));
    }

    private function createTableIfNotExists(): void
    {
        $this->db->exec("
            CREATE TABLE IF NOT EXISTS blocked_ips (
                id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
                ip VARCHAR(45) NOT NULL,
                reason VARCHAR(255) DEFAULT NULL,
                blocked_until DATETIME NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                INDEX idx_ip (ip),
                INDEX idx_blocked_until (blocked_until)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
        ");
    }
}

?>
