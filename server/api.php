<?php
declare(strict_types=1);

// CORS headers so Windows Electron app & web clients can connect smoothly
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Ajanda-Token, Authorization');
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

$configPath = __DIR__ . '/config.php';
if (!file_exists($configPath)) {
    http_response_code(500);
    echo json_encode(['ok' => false, 'error' => 'config.php bulunamadi']);
    exit;
}
require_once $configPath;

$dataDir = __DIR__ . '/data';
if (!is_dir($dataDir)) {
    @mkdir($dataDir, 0750, true);
}

$storeFile = $dataDir . '/agenda-store.php';
$secretFile = $dataDir . '/secret.php';
$lockFile = $dataDir . '/.lock';
$phpGuard = "<?php http_response_code(403); exit; ?>\n";

function getSigningSecret(string $secretFile, string $phpGuard): string {
    if (file_exists($secretFile)) {
        $raw = file_get_contents($secretFile);
        if ($raw !== false) {
            $pos = strpos($raw, "\n");
            if ($pos !== false) {
                $val = trim(substr($raw, $pos + 1));
                if (strlen($val) >= 32) {
                    return $val;
                }
            }
        }
    }
    $secret = bin2hex(random_bytes(32));
    @file_put_contents($secretFile, $phpGuard . $secret . "\n", LOCK_EX);
    return $secret;
}

function createToken(string $secret, int $days): string {
    $exp = time() + ($days * 86400);
    $payload = base64_encode(json_encode(['exp' => $exp, 'v' => 1]));
    $sig = hash_hmac('sha256', $payload, $secret);
    return $payload . '.' . $sig;
}

function verifyToken(?string $token, string $secret): bool {
    if (!$token || strpos($token, '.') === false) return false;
    [$payload, $sig] = explode('.', $token, 2);
    $expected = hash_hmac('sha256', $payload, $secret);
    if (!hash_equals($expected, $sig)) return false;
    $decoded = json_decode((string)base64_decode($payload), true);
    if (!is_array($decoded) || !isset($decoded['exp'])) return false;
    return (int)$decoded['exp'] > time();
}

function getRequestToken(): ?string {
    if (!empty($_SERVER['HTTP_X_AJANDA_TOKEN'])) {
        return trim((string)$_SERVER['HTTP_X_AJANDA_TOKEN']);
    }
    if (!empty($_SERVER['HTTP_AUTHORIZATION']) && preg_match('/Bearer\s+(.+)/i', (string)$_SERVER['HTTP_AUTHORIZATION'], $m)) {
        return trim($m[1]);
    }
    return null;
}

function readStore(string $storeFile): array {
    $default = [
        'version' => 3,
        'rev' => 0,
        'updatedAt' => gmdate('c'),
        'items' => [],
        'categories' => [],
        'deletedIds' => new stdClass(),
        'deletedCategoryIds' => new stdClass(),
        'hasDismissedSample' => true,
    ];
    if (!file_exists($storeFile)) {
        return $default;
    }
    $raw = file_get_contents($storeFile);
    if ($raw === false) return $default;
    $pos = strpos($raw, "\n");
    $json = $pos !== false ? substr($raw, $pos + 1) : $raw;
    $decoded = json_decode($json, true);
    if (!is_array($decoded)) return $default;
    return [
        'version' => (int)($decoded['version'] ?? 3),
        'rev' => (int)($decoded['rev'] ?? 0),
        'updatedAt' => (string)($decoded['updatedAt'] ?? gmdate('c')),
        'items' => is_array($decoded['items'] ?? null) ? $decoded['items'] : [],
        'categories' => is_array($decoded['categories'] ?? null) ? $decoded['categories'] : [],
        'deletedIds' => is_array($decoded['deletedIds'] ?? null) ? $decoded['deletedIds'] : [],
        'deletedCategoryIds' => is_array($decoded['deletedCategoryIds'] ?? null) ? $decoded['deletedCategoryIds'] : [],
        'hasDismissedSample' => (bool)($decoded['hasDismissedSample'] ?? true),
    ];
}

function writeStoreAtomic(string $storeFile, string $phpGuard, array $store): void {
    $tmp = $storeFile . '.tmp.' . getmypid();
    $json = json_encode($store, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    file_put_contents($tmp, $phpGuard . $json);
    rename($tmp, $storeFile);
}

function itemTimestamp(array $item): string {
    return (string)($item['updatedAt'] ?? $item['completedAt'] ?? $item['createdAt'] ?? '1970-01-01T00:00:00.000Z');
}

function mergeRecords(array $serverList, array $clientList, array $mergedDeleted): array {
    $byId = [];
    foreach ($serverList as $rec) {
        if (!is_array($rec) || empty($rec['id'])) continue;
        $byId[(string)$rec['id']] = $rec;
    }
    foreach ($clientList as $rec) {
        if (!is_array($rec) || empty($rec['id'])) continue;
        $id = (string)$rec['id'];
        if (!isset($byId[$id])) {
            $byId[$id] = $rec;
        } else {
            if (strcmp(itemTimestamp($rec), itemTimestamp($byId[$id])) >= 0) {
                $byId[$id] = $rec;
            }
        }
    }

    // Apply tombstones (deletedAt >= updatedAt wins)
    $result = [];
    foreach ($byId as $id => $rec) {
        if (isset($mergedDeleted[$id]) && strcmp((string)$mergedDeleted[$id], itemTimestamp($rec)) >= 0) {
            continue;
        }
        $result[] = $rec;
    }
    return $result;
}

function mergeTombstones(array $a, array $b): array {
    $out = $a;
    foreach ($b as $id => $ts) {
        $idStr = (string)$id;
        $tsStr = (string)$ts;
        if (!isset($out[$idStr]) || strcmp($tsStr, (string)$out[$idStr]) > 0) {
            $out[$idStr] = $tsStr;
        }
    }
    return $out;
}

$secret = getSigningSecret($secretFile, $phpGuard);
$action = isset($_GET['action']) ? (string)$_GET['action'] : 'ping';

// 1. Public ping (lets clients detect server availability)
if ($action === 'ping') {
    echo json_encode([
        'ok' => true,
        'app' => 'ajanda',
        'version' => 3,
        'requiresAuth' => true,
    ]);
    exit;
}

// 2. Login with password from config.php
if ($action === 'login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode((string)file_get_contents('php://input'), true);
    $password = is_array($body) ? (string)($body['password'] ?? '') : '';
    $configured = defined('AJANDA_PASSWORD') ? (string)AJANDA_PASSWORD : '';

    if ($configured === '' || !hash_equals($configured, $password)) {
        // Gentle delay against brute-force guessing
        usleep(350000);
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'Hatali sifre']);
        exit;
    }

    $days = defined('AJANDA_TOKEN_DAYS') ? (int)AJANDA_TOKEN_DAYS : 180;
    $token = createToken($secret, max(1, $days));
    echo json_encode(['ok' => true, 'token' => $token]);
    exit;
}

// All actions below require valid token
$token = getRequestToken();
if (!verifyToken($token, $secret)) {
    http_response_code(401);
    echo json_encode(['ok' => false, 'error' => 'Oturum gecersiz veya suresi dolmus']);
    exit;
}

// 3. Lightweight revision check
if ($action === 'meta') {
    $store = readStore($storeFile);
    echo json_encode([
        'ok' => true,
        'rev' => (int)$store['rev'],
        'updatedAt' => $store['updatedAt'],
    ]);
    exit;
}

// 4. Full pull
if ($action === 'pull') {
    $store = readStore($storeFile);
    echo json_encode([
        'ok' => true,
        'rev' => (int)$store['rev'],
        'data' => $store,
    ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// 5. Atomic lock + smart item-level merge sync
if ($action === 'sync' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $body = json_decode((string)file_get_contents('php://input'), true);
    if (!is_array($body)) {
        http_response_code(400);
        echo json_encode(['ok' => false, 'error' => 'Gecersiz JSON']);
        exit;
    }

    $lockFp = fopen($lockFile, 'c+');
    if (!$lockFp) {
        http_response_code(500);
        echo json_encode(['ok' => false, 'error' => 'Kilit dosyasi acilamadi']);
        exit;
    }

    flock($lockFp, LOCK_EX);
    try {
        $serverStore = readStore($storeFile);
        $replaceAll = !empty($body['replaceAll']);

        if ($replaceAll) {
            $mergedItems = is_array($body['items'] ?? null) ? $body['items'] : [];
            $mergedCategories = is_array($body['categories'] ?? null) ? $body['categories'] : [];
            $mergedDeletedIds = is_array($body['deletedIds'] ?? null) ? $body['deletedIds'] : [];
            $mergedDeletedCatIds = is_array($body['deletedCategoryIds'] ?? null) ? $body['deletedCategoryIds'] : [];
        } else {
            $serverDeletedIds = is_array($serverStore['deletedIds']) ? $serverStore['deletedIds'] : [];
            $clientDeletedIds = is_array($body['deletedIds'] ?? null) ? $body['deletedIds'] : [];
            $mergedDeletedIds = mergeTombstones($serverDeletedIds, $clientDeletedIds);

            $serverDeletedCats = is_array($serverStore['deletedCategoryIds']) ? $serverStore['deletedCategoryIds'] : [];
            $clientDeletedCats = is_array($body['deletedCategoryIds'] ?? null) ? $body['deletedCategoryIds'] : [];
            $mergedDeletedCatIds = mergeTombstones($serverDeletedCats, $clientDeletedCats);

            $clientItems = is_array($body['items'] ?? null) ? $body['items'] : [];
            $mergedItems = mergeRecords($serverStore['items'], $clientItems, $mergedDeletedIds);

            $clientCats = is_array($body['categories'] ?? null) ? $body['categories'] : [];
            $mergedCategories = mergeRecords($serverStore['categories'], $clientCats, $mergedDeletedCatIds);
        }

        $nextRev = ((int)$serverStore['rev']) + 1;
        $nextStore = [
            'version' => 3,
            'rev' => $nextRev,
            'updatedAt' => gmdate('c'),
            'items' => array_values($mergedItems),
            'categories' => array_values($mergedCategories),
            'deletedIds' => empty($mergedDeletedIds) ? new stdClass() : $mergedDeletedIds,
            'deletedCategoryIds' => empty($mergedDeletedCatIds) ? new stdClass() : $mergedDeletedCatIds,
            'hasDismissedSample' => (bool)($body['hasDismissedSample'] ?? $serverStore['hasDismissedSample'] ?? true),
        ];

        writeStoreAtomic($storeFile, $phpGuard, $nextStore);

        echo json_encode([
            'ok' => true,
            'rev' => $nextRev,
            'data' => $nextStore,
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    } finally {
        flock($lockFp, LOCK_UN);
        fclose($lockFp);
    }
    exit;
}

http_response_code(400);
echo json_encode(['ok' => false, 'error' => 'Bilinmeyen istek']);
