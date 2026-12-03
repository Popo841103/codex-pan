<?php
/**
 * CO-HUB — Airwallex webhook receiver (webhook.php)
 *
 * Airwallex POSTs here when a payment link is paid. This script:
 *  1. Verifies the webhook signature (HMAC-SHA256 over
 *     x-timestamp + raw body, hex, in the x-signature header).
 *  2. On payment_link.paid (or payment_intent.succeeded), finds the
 *     matching order in orders/ by the link reference (= order ref),
 *     marks it paid, and emails the team + the guest.
 *  3. Always answers 200 quickly after verification (Airwallex retries
 *     deliveries that fail, so a slow answer creates duplicates).
 *
 * Register this URL in Airwallex: Developer → Webhooks → add
 * https://cohub.jovianhome.com/booking/webhook.php and subscribe to
 * payment_link.paid and payment_intent.succeeded. Copy the secret
 * shown there into config.php $webhookSecret.
 */

require_once __DIR__ . '/config.php';

$rawBody   = file_get_contents('php://input');
$timestamp = $_SERVER['HTTP_X_TIMESTAMP'] ?? '';
$signature = $_SERVER['HTTP_X_SIGNATURE'] ?? '';

// ---------------------------------------------------------------------------
// 1. Verify signature. Reject anything unsigned, stale (>5 min) or mismatched.
// ---------------------------------------------------------------------------
$ok = false;
if ($timestamp !== '' && $signature !== '' && $webhookSecret !== 'PASTE_WEBHOOK_SECRET_HERE') {
    $tsMs = (int)$timestamp;
    if (abs(time() - (int)($tsMs / 1000)) <= 300) {
        $expected = hash_hmac('sha256', $timestamp . $rawBody, $webhookSecret);
        $ok = hash_equals($expected, $signature);
    }
}
if (!$ok) {
    http_response_code(401);
    echo 'bad signature';
    exit;
}

$event = json_decode($rawBody, true);
$type  = $event['name'] ?? $event['type'] ?? '';
$data  = $event['data'] ?? $event;

// Log every verified delivery (for debugging; rotate / clean up sometimes).
file_put_contents(__DIR__ . '/webhooks.log',
    date('c') . ' ' . $type . ' ' . $rawBody . "\n", FILE_APPEND);

// ---------------------------------------------------------------------------
// 2. Find the order and mark it paid
// ---------------------------------------------------------------------------
function load_order($refNo) {
    $f = __DIR__ . '/orders/' . $refNo . '.json';
    if (!preg_match('/^[A-Za-z0-9\-]+$/', $refNo) || !is_file($f)) return [null, null];
    return [json_decode(file_get_contents($f), true), $f];
}

function save_order($f, $order) {
    file_put_contents($f, json_encode($order, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
}

function mark_paid($refNo, $intentId) {
    global $notifyEmail;
    list($order, $f) = load_order($refNo);
    if (!$order) return;
    if (($order['status'] ?? '') === 'paid') return;  // duplicate delivery: ignore
    $order['status'] = 'paid';
    $order['paid_at'] = date('c');
    if ($intentId) $order['payment_intent_id'] = $intentId;
    save_order($f, $order);

    $subject = 'CO-HUB booking PAID — ' . $refNo;
    $body = "A CO-HUB booking has been paid via Airwallex.\n\n"
          . "Order: " . $refNo . "\n"
          . "Room: " . $order['roomName'] . " x" . $order['qty'] . "\n"
          . "Dates: " . $order['checkin'] . " to " . $order['checkout']
          . " (" . $order['nights'] . " night(s))\n"
          . "Amount: " . $order['currency'] . " " . $order['amount'] . "\n"
          . "Guest: " . $order['name'] . " <" . $order['email'] . "> " . $order['phone'] . "\n"
          . "Payment intent: " . ($intentId ?: 'n/a') . "\n\n"
          . "Please confirm the room is available and reply to the guest.";
    @mail($notifyEmail, $subject, $body,
        "From: CO-HUB bookings <" . $notifyEmail . ">\r\nContent-Type: text/plain; charset=UTF-8");

    $guestBody = "Hello " . $order['name'] . ",\n\n"
          . "Thank you — we have received your payment for your CO-HUB stay.\n\n"
          . "Order: " . $refNo . "\n"
          . "Room: " . $order['roomName'] . " x" . $order['qty'] . "\n"
          . "Dates: " . $order['checkin'] . " to " . $order['checkout']
          . " (" . $order['nights'] . " night(s))\n"
          . "Amount paid: " . $order['currency'] . " " . $order['amount'] . "\n\n"
          . "The CO-HUB team will confirm your booking and send check-in instructions shortly.\n"
          . "Questions? WhatsApp +60 17-849 7319 or email cohubcom@gmail.com.\n\n"
          . "CO-HUB · 38B Jalan Nagasari, Bukit Bintang, 50200 Kuala Lumpur";
    @mail($order['email'], 'CO-HUB booking confirmed — ' . $refNo, $guestBody,
        "From: CO-HUB <" . $notifyEmail . ">\r\nContent-Type: text/plain; charset=UTF-8");
}

if ($type === 'payment_link.paid') {
    // The link's reference is our order ref.
    $refNo = $data['reference'] ?? '';
    $intentId = $data['latest_successful_payment_intent_id'] ?? '';
    if ($refNo) mark_paid($refNo, $intentId);
} elseif ($type === 'payment_intent.succeeded') {
    // Match by payment intent id: ask Airwallex which link it belongs to.
    $intentId = $data['id'] ?? '';
    if ($intentId) {
        foreach (glob(__DIR__ . '/orders/*.json') as $f) {
            $order = json_decode(file_get_contents($f), true);
            if (!$order || ($order['status'] ?? '') === 'paid' || empty($order['payment_link_id'])) continue;
            list($code, $link) = airwallex_request('GET', '/api/v1/pa/payment_links/' . $order['payment_link_id']);
            if ($code === 200 && ($link['status'] ?? '') === 'PAID'
                && ($link['latest_successful_payment_intent_id'] ?? '') === $intentId) {
                mark_paid($order['refNo'], $intentId);
                break;
            }
        }
    }
}

http_response_code(200);
echo 'ok';
