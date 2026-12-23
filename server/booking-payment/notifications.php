<?php
require_once __DIR__.'/payment.php';

function receivePayment(string $body, string $stamp, string $signature, string $secret,
                        string $dir, callable $request, callable $notify): int {
    if ($secret === '' || $secret === 'PASTE_WEBHOOK_SECRET_HERE' || !preg_match('/^[0-9]{13}$/D',$stamp)
        || abs(time()-intdiv((int)$stamp,1000)) > 300
        || !hash_equals(hash_hmac('sha256',$stamp.$body,$secret),$signature)) return 401;

    $event = json_decode($body,true);
    $type = $event['name'] ?? $event['type'] ?? '';
    $data = $event['data'] ?? $event;
    if (is_array($data['object'] ?? null)) $data = $data['object'];
    if (!in_array($type,['payment_link.paid','payment_intent.succeeded'],true)) return 200;
    $intent = $type === 'payment_intent.succeeded';
    $ref = $data['reference'] ?? $data['metadata']['order_ref'] ?? '';
    $path = orderPath($dir,$ref);
    if (!$path || empty($data['id'])) return 200;

    // Serialize duplicate deliveries. Atomic replacement keeps status readers consistent.
    $lock = fopen($path.'.lock','c');
    if (!$lock) return 503;
    try {
        if (!flock($lock,LOCK_EX)) return 503;
        $order = json_decode(file_get_contents($path),true);
        if (!belongsToSite($order,$ref) || ($order['status'] ?? '') !== 'pending_payment') return 200;
        $id = $order['payment_link_id'];
        if ($intent) {
            if (isset($data['payment_link_id']) && $data['payment_link_id'] !== $id) return 200;
            [$code,$link] = $request('GET','/api/v1/pa/payment_links/'.rawurlencode($id));
            if ($code !== 200) return 503;
            if (($link['status'] ?? '') !== 'PAID' || ($link['latest_successful_payment_intent_id'] ?? '') !== $data['id']) return 200;
        } else {
            $link = $data;
        }
        if (($link['id'] ?? '') !== $id || ($link['reference'] ?? '') !== $ref
            || ($link['currency'] ?? '') !== $order['currency'] || !is_numeric($link['amount'] ?? null)
            || round($link['amount']*100) !== round($order['amount']*100)) return 200;
        $order['status'] = 'paid';
        $order['paid_at'] = date('c');
        $order['payment_intent_id'] = $link['latest_successful_payment_intent_id'] ?? '';
        $json = json_encode($order,JSON_THROW_ON_ERROR);
        if (file_put_contents($path.'.tmp',$json) !== strlen($json) || !rename($path.'.tmp',$path)) return 503;
    } finally {
        fclose($lock);
    }
    $notify($order);
    return 200;
}

function sendReceipts(array $order, string $team, callable $send): void {
    $ref = $order['refNo'];
    $shop = ($order['type'] ?? 'stay') === 'shop';
    $item = $shop ? $order['product_id'].' / '.$order['format']
                  : $order['roomName'].' '.$order['checkin'].' – '.$order['checkout'];
    $summary = "$ref\n$item × ".$order['qty']."\n".$order['currency'].' '.$order['amount']."\n";
    $headers = "From: CO-HUB <$team>\r\nContent-Type: text/plain; charset=UTF-8";
    $details = $shop ? 'Check shopper contact and arrange fulfilment in Airwallex.'
                     : $order['name'].' '.$order['phone'].' '.$order['email'];
    $send($team,'CO-HUB '.($shop?'shop':'stay').' paid — '.$ref,$summary.$details,$headers);
    if (!$shop && filter_var($order['email'],FILTER_VALIDATE_EMAIL)) {
        $send($order['email'],'CO-HUB payment received — '.$ref,
            "Thank you for your payment. Our team will confirm your stay separately.\n".$summary.
            "CO-HUB · 38B Jalan Berangan, Bukit Bintang, 50200 Kuala Lumpur",$headers);
    }
}
