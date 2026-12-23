<?php
require_once __DIR__.'/payment.php';
header('Cache-Control: no-store');
header('Referrer-Policy: no-referrer');
$ref = $_GET['ref'] ?? '';
$path = orderPath(__DIR__.'/orders',$ref);
$order = $path ? json_decode(file_get_contents($path),true) : null;
if (!$order || !belongsToSite($order,$ref)) {
    http_response_code(404);
    exit('Order not found');
}
// Only verified notifications change status. Do not expose contact details or old payment links.
?>
<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CO-HUB · Airwallex</title>
<link rel="stylesheet" href="../styles.css">
</head><body>
<main class="section">
<label class="language-tools">🌐 <select id="language" aria-label="Language">
<option value="en">English</option><option value="zh">简体中文</option><option value="ms">Bahasa Melayu</option>
</select></label>
<?php if ($order['status'] === 'paid'): ?>
<h1 data-en="Payment received" data-zh="已收到付款" data-ms="Bayaran diterima">Payment received</h1>
<?php else: ?>
<h1 data-en="Awaiting payment confirmation" data-zh="等待付款确认" data-ms="Menunggu pengesahan bayaran">Awaiting payment confirmation</h1>
<?php endif; ?>
<p><?= htmlspecialchars($ref) ?></p>
<p>CO-HUB · 38B Jalan Berangan, Bukit Bintang, 50200 Kuala Lumpur</p>
<a href="mailto:cohubcom@gmail.com">cohubcom@gmail.com</a>
</main>

<script src="../languages.js?v=20261223"></script>
<script>
  const selector = document.querySelector('#language');
  selector.addEventListener('change', () => {
    document.querySelectorAll('[data-en]').forEach(element => {
      const copy = element.dataset[selector.value];
      if (copy) element.textContent = copy.replaceAll('\\n', '\n');
    });
  });
  selector.dispatchEvent(new Event('change'));
</script>
</body>
</html>
