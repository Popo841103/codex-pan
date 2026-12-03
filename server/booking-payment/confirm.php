<?php
/**
 * CO-HUB — booking status check (confirm.php)
 *
 * Usage: confirm.php?ref=COHUB-20261225-AB12
 * Shows whether the booking for that order ref has been paid.
 * If the order is still pending and has a payment link, this page asks
 * Airwallex for the link's current status and updates the order.
 * (Airwallex's payment page does not redirect the guest back here, so
 * this page is a status check — the guest gets the link from pay.php,
 * and payment confirmation also arrives by email + webhook.)
 */

require_once __DIR__ . '/config.php';

$refNo = $_GET['ref'] ?? '';
if (!preg_match('/^[A-Za-z0-9\-]+$/', $refNo)) {
    http_response_code(400);
    echo '<h1>Booking not found</h1><p>Please check the order reference.</p>';
    exit;
}
$f = __DIR__ . '/orders/' . $refNo . '.json';
if (!is_file($f)) {
    http_response_code(404);
    echo '<h1>Booking not found</h1><p>No booking with reference ' . htmlspecialchars($refNo) . '.</p>';
    exit;
}
$order = json_decode(file_get_contents($f), true);

// If still pending, ask Airwallex for the live link status.
if (($order['status'] ?? '') !== 'paid' && !empty($order['payment_link_id'])) {
    list($code, $link) = airwallex_request('GET', '/api/v1/pa/payment_links/' . $order['payment_link_id']);
    if ($code === 200 && ($link['status'] ?? '') === 'PAID') {
        $order['status'] = 'paid';
        $order['paid_at'] = date('c');
        if (!empty($link['latest_successful_payment_intent_id'])) {
            $order['payment_intent_id'] = $link['latest_successful_payment_intent_id'];
        }
        file_put_contents($f, json_encode($order, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));
    }
}

$paid = ($order['status'] ?? '') === 'paid';
?>
<!DOCTYPE html>
<html lang="en"><head><meta charset="UTF-8">
<title>Booking <?php echo htmlspecialchars($refNo); ?> — CO-HUB</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;background:#faf6f0;color:#2b2620;padding:60px 20px}
.box{max-width:560px;margin:0 auto;background:#fff;border:1px solid #e8dfd2;border-radius:18px;padding:28px;box-shadow:0 1px 5px rgba(43,38,32,.06)}
h1{font-family:Georgia,'Times New Roman',serif;font-size:26px;margin:0 0 10px}
.ok{color:#2e6b4f}.warn{color:#b7791f}
a{color:#c2572f}.muted{color:#8a7d6d;font-size:14px}</style></head>
<body><div class="box">
<?php if ($paid): ?>
  <h1 class="ok">✓ Payment received — thank you!</h1>
  <p>Your CO-HUB booking is paid. The team will confirm your room and send check-in instructions to your email.</p>
<?php else: ?>
  <h1 class="warn">Payment not received yet</h1>
  <p>We have not received a payment for this booking yet. If you just paid, please wait a minute and refresh this page. If you have not paid yet, use the payment link below (it expires 30 minutes after it was created).</p>
  <?php if (!empty($order['payment_url'])): ?>
    <p><a href="<?php echo htmlspecialchars($order['payment_url']); ?>">Continue to payment →</a></p>
  <?php endif; ?>
<?php endif; ?>
<p>
  Order: <b><?php echo htmlspecialchars($refNo); ?></b><br>
  Room: <?php echo htmlspecialchars($order['roomName']); ?> × <?php echo (int)$order['qty']; ?><br>
  Dates: <?php echo htmlspecialchars($order['checkin']); ?> → <?php echo htmlspecialchars($order['checkout']); ?>
  (<?php echo (int)$order['nights']; ?> night(s))<br>
  Total: <?php echo htmlspecialchars($order['currency']); ?> <?php echo htmlspecialchars($order['amount']); ?><br>
  Guest: <?php echo htmlspecialchars($order['name']); ?> · <?php echo htmlspecialchars($order['email']); ?>
</p>
<p class="muted">Questions? WhatsApp +60 17-849 7319 or email cohubcom@gmail.com · 38B Jalan Nagasari, Bukit Bintang, 50200 Kuala Lumpur.</p>
</div></body></html>
