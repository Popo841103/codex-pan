<?php
/**
 * CO-HUB — Airwallex payment handover (pay.php)
 *
 * The booking form (booking.html) posts here. This script:
 *  1. Validates the booking and re-calculates the price ON THE SERVER
 *     (the amount from the browser is never trusted).
 *  2. Calls the Airwallex Payment Links API to create a one-time
 *     payment link for this exact order (fixed amount, MYR).
 *  3. Redirects the guest to Airwallex's hosted checkout page to pay
 *     by card. Airwallex notifies webhook.php when the payment
 *     succeeds; the guest sees Airwallex's confirmation page.
 *
 * SECURITY — READ THIS BEFORE DEPLOYING:
 *  - Put the real Client ID / API Key in config.php, on the server only.
 *    NEVER put them in booking.html, in JavaScript, or in any public file.
 *  - This file must live on the same server as the website (PHP).
 *  - Prices: change the numbers in config.php $rates (and the matching
 *    PRICES in booking.html) when rates are decided.
 */

require_once __DIR__ . '/config.php';

// ---------------------------------------------------------------------------
// 1. Validate input
// ---------------------------------------------------------------------------
function bad($msg) {
    http_response_code(400);
    echo '<h1>Booking problem</h1><p>' . htmlspecialchars($msg) . '</p>'
       . '<p><a href="booking.html">← Back to booking</a></p>';
    exit;
}

$roomCode   = $_POST['room_code']   ?? '';
$checkin    = $_POST['checkin']     ?? '';
$checkout   = $_POST['checkout']    ?? '';
$qty        = (int)($_POST['qty']   ?? 0);
$guestName  = trim($_POST['guest_name']  ?? '');
$guestEmail = trim($_POST['guest_email'] ?? '');
$guestPhone = trim($_POST['guest_phone'] ?? '');

if (!isset($rates[$roomCode])) bad('Please choose a room type.');
if ($qty < 1 || $qty > $roomMaxQty[$roomCode]) bad('Please choose a valid number of beds / rooms.');
if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $checkin) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $checkout)) {
    bad('Please pick check-in and check-out dates.');
}
$ci = strtotime($checkin); $co = strtotime($checkout);
if ($co <= $ci) bad('Check-out must be after check-in.');
$nights = (int)(($co - $ci) / 86400);
if ($nights < 1 || $nights > 60) bad('Stay must be 1–60 nights.');
if ($guestName === '' || mb_strlen($guestName) > 100) bad('Please enter the guest name.');
if (!filter_var($guestEmail, FILTER_VALIDATE_EMAIL)) bad('Please enter a valid email address.');
if ($guestPhone === '' || mb_strlen($guestPhone) > 30) bad('Please enter a phone / WhatsApp number.');

// ---------------------------------------------------------------------------
// 2. Price on the server (never trust the browser's total)
// ---------------------------------------------------------------------------
$amount = $rates[$roomCode] * $qty * $nights;
$amountNum = round($amount, 2);
$amountStr = number_format($amountNum, 2, '.', '');

// Unique order number: COHUB-20261225-AB12
$refNo = 'COHUB-' . date('Ymd') . '-' . strtoupper(substr(bin2hex(random_bytes(2)), 0, 4));
$desc = $roomNames[$roomCode] . ' x' . $qty . ', ' . $nights . ' night(s), '
      . $checkin . ' to ' . $checkout;

if ($clientId === 'PASTE_CLIENT_ID_HERE' || $apiKey === 'PASTE_API_KEY_HERE') {
    bad('Payment is not configured yet — the Airwallex API credentials have not been set on the server. '
      . 'Please contact CO-HUB (WhatsApp +60 17-849 7319).');
}

// ---------------------------------------------------------------------------
// 3. Save the order locally (so webhook.php / confirm.php can match it)
// ---------------------------------------------------------------------------
$logDir = __DIR__ . '/orders';
if (!is_dir($logDir)) mkdir($logDir, 0750, true);
$order = [
    'refNo' => $refNo, 'room' => $roomCode, 'roomName' => $roomNames[$roomCode],
    'checkin' => $checkin, 'checkout' => $checkout, 'nights' => $nights,
    'qty' => $qty, 'amount' => $amountStr, 'currency' => $currency,
    'name' => $guestName, 'email' => $guestEmail, 'phone' => $guestPhone,
    'created' => date('c'), 'status' => 'pending_payment',
];
if (file_put_contents($logDir . '/' . $refNo . '.json',
    json_encode($order, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE)) === false) {
    bad('Could not save this booking, please try again — or contact CO-HUB (WhatsApp +60 17-849 7319).');
}

// ---------------------------------------------------------------------------
// 4. Create a one-time Airwallex payment link for this order
//    POST /api/v1/pa/payment_links/create
// ---------------------------------------------------------------------------
$linkBody = [
    'reusable' => false,
    'title' => 'CO-HUB stay — ' . $refNo,
    'description' => $desc,
    'amount' => $amountNum,
    'currency' => $currency,
    'reference' => $refNo,
    'metadata' => [
        'order_ref' => $refNo,
        'room' => $roomCode,
        'checkin' => $checkin,
        'checkout' => $checkout,
        'nights' => (string)$nights,
        'qty' => (string)$qty,
    ],
    // Link expires 30 minutes after creation; guest must pay within that time.
    'expires_at' => gmdate('Y-m-d\TH:i:s\Z', time() + 1800),
    'collectable_shopper_info' => ['phone_number' => true, 'message' => false],
];
list($code, $data) = airwallex_request('POST', '/api/v1/pa/payment_links/create', $linkBody);

if (!in_array($code, [200, 201], true) || empty($data['url'])) {  // 建链接成功返回 201
    $detail = '';
    if (is_array($data) && !empty($data['message'])) $detail = ' (' . $data['message'] . ')';
    bad('Could not start the payment right now, please try again' . $detail
      . ' — or contact CO-HUB (WhatsApp +60 17-849 7319). Order ref: ' . $refNo);
}

$order['payment_link_id'] = $data['id'] ?? '';
$order['payment_url'] = $data['url'];
file_put_contents($logDir . '/' . $refNo . '.json',
    json_encode($order, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

// ---------------------------------------------------------------------------
// 5. Forward the guest to Airwallex's hosted checkout page
// ---------------------------------------------------------------------------
?>
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
<title>Redirecting to secure payment — CO-HUB</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#faf6f0;color:#2b2620;text-align:center;padding:80px 20px}
h1{font-family:Georgia,'Times New Roman',serif;font-size:24px}.box{max-width:520px;margin:0 auto;background:#fff;border:1px solid #e8dfd2;border-radius:18px;padding:32px;box-shadow:0 1px 5px rgba(43,38,32,.06)}
a{color:#c2572f}</style></head>
<body><div class="box">
<h1>Redirecting to secure payment…</h1>
<p>Order <b><?php echo htmlspecialchars($refNo); ?></b> · RM <?php echo htmlspecialchars($amountStr); ?><br>
You are being sent to Airwallex's secure checkout page to pay by card.</p>
<p>After payment, you will see a confirmation on the Airwallex page and receive a confirmation email. You can also check your booking status here:<br>
<a href="confirm.php?ref=<?php echo urlencode($refNo); ?>">Check booking <?php echo htmlspecialchars($refNo); ?></a></p>
<p>If you are not redirected in a few seconds, press the button below.</p>
<p><a href="<?php echo htmlspecialchars($data['url']); ?>" style="display:inline-block;padding:12px 26px;background:#d9a441;color:#1a1408;border-radius:8px;text-decoration:none;font-weight:bold">Continue to payment →</a></p>
</div>
<script>window.location.href = <?php echo json_encode($data['url']); ?>;</script>
</body></html>
