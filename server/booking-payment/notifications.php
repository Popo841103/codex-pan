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
    // Hosted link payments may carry our reference only inside the title.
    if ($intent && $ref === '' && is_string($data['merchant_order_id'] ?? null)
        && preg_match('/COHUB-(?:SHOP-)?[0-9]{8}-[A-F0-9]{32}$/D',$data['merchant_order_id'],$match)) $ref = $match[0];
    $path = orderPath($dir,$ref);
    if (!$path || empty($data['id'])) return 200;

    // Serialize duplicate deliveries, sending included, so two events cannot both notify.
    // Atomic replacement keeps status readers consistent.
    $lock = fopen($path.'.lock','c');
    if (!$lock) return 503;
    try {
        if (!flock($lock,LOCK_EX)) return 503;
        $order = json_decode(file_get_contents($path),true);
        if (!belongsToSite($order,$ref)) return 200;
        $paid = ($order['status'] ?? '') === 'paid';
        // A paid order without notified_at still owes the team a message.
        if ($paid ? isset($order['notified_at']) : ($order['status'] ?? '') !== 'pending_payment') return 200;
        $id = $order['payment_link_id'];
        if ($intent) {
            if (isset($data['payment_link_id']) && $data['payment_link_id'] !== $id) return 200;
            [$code,$link] = $request('GET','/api/v1/pa/payment_links/'.rawurlencode($id));
            if ($code !== 200 || ($link['status'] ?? '') === 'UNPAID') return 503;
            if (($link['status'] ?? '') !== 'PAID' || ($link['latest_successful_payment_intent_id'] ?? '') !== $data['id']) return 200;
        } else {
            $link = $data;
        }
        if (($link['id'] ?? '') !== $id || ($link['reference'] ?? '') !== $ref
            || ($link['currency'] ?? '') !== $order['currency'] || !is_numeric($link['amount'] ?? null)
            || round($link['amount']*100) !== round($order['amount']*100)) return 200;
        if (!$paid) {
            $order['status'] = 'paid';
            $order['paid_at'] = date('c');
            $order['payment_intent_id'] = $link['latest_successful_payment_intent_id'] ?? '';
            if (!saveOrder($path,$order)) return 503;
        }
        // Payment is already recorded. A 503 makes Airwallex deliver again, for about three days.
        [$order['notified'],$complete] = $notify($order);
        if ($complete) $order['notified_at'] = date('c');
        if (!saveOrder($path,$order) || !$complete) {
            error_log("CO-HUB notification: pending for $ref");
            return 503;
        }
        return 200;
    } finally {
        fclose($lock);
    }
}

function saveOrder(string $path, array $order): bool {
    $json = json_encode($order,JSON_THROW_ON_ERROR);
    return file_put_contents($path.'.tmp',$json) === strlen($json) && rename($path.'.tmp',$path);
}

// Shoppers type their details on the hosted page, so they exist only in Airwallex.
function shopperContact(string $intentId, callable $request): array {
    if ($intentId === '') return [];
    try {
        [$code,$intent] = $request('GET','/api/v1/pa/payment_intents/'.rawurlencode($intentId));
    } catch (Throwable $e) {
        return [];
    }
    $customer = $code === 200 && is_array($intent['customer'] ?? null) ? $intent['customer'] : [];
    $name = $customer['name'] ?? trim(($customer['first_name'] ?? '').' '.($customer['last_name'] ?? ''));
    return array_filter(['name'=>$name, 'phone'=>$customer['phone_number'] ?? '', 'email'=>$customer['email'] ?? '']);
}

// Returns the recipients reached so far and whether nobody is left to notify.
function sendReceipts(array $order, string $team, callable $send, callable $contact): array {
    $done = $order['notified'] ?? [];
    $ref = $order['refNo'];
    $shop = ($order['type'] ?? 'stay') === 'shop';
    if ($shop) {
        $names = json_decode((string)@file_get_contents(__DIR__.'/catalogue-names.json'),true);
        $item = ($names[$order['product_id']] ?? $order['product_id']).' / '.$order['format'];
    } else {
        $item = $order['roomName'].' '.$order['checkin'].' – '.$order['checkout'];
    }
    $total = $order['currency'].' '.$order['amount'];
    if (!in_array('team',$done,true)) {
        $who = $shop ? $contact($order['payment_intent_id'] ?? '') : $order;
        $lines = ['COHUB 官网收到一笔付款。', '', "商品：$item", '数量：'.$order['qty'], "金额：$total",
            '付款时间：'.(new DateTimeImmutable($order['paid_at']))->setTimezone(new DateTimeZone('Asia/Kuala_Lumpur'))->format('Y-m-d H:i').'（吉隆坡）',
            '', '客人：'.($who['name'] ?? '未取到'), '电话：'.($who['phone'] ?? '未取到，请在 Airwallex 按订单号查看'),
            '邮箱：'.($who['email'] ?? '未取到'), '', "订单号：$ref", '',
            !$shop ? '请联系客人安排交付。' : (isDeliverable($order['product_id'])
                ? '交付方式：客人到店自取（周二至周四、周日 8:45–21:00，周五、周六 8:45–22:00，周一休息），或付款后用 WhatsApp 要求 Lalamove 配送。配送先报实际运费，收到运费再叫车；每趟货值不得超过 RM500。'
                : '交付方式：客人到店自取（周二至周四、周日 8:45–21:00，周五、周六 8:45–22:00，周一休息，38B Jalan Berangan）。请先备货；取酒时核对年满 21 岁。')];
        if ($send($team,"新付款 $total · $item × ".$order['qty'],implode("\n",$lines))) $done[] = 'team';
    }
    $guest = !$shop && filter_var($order['email'],FILTER_VALIDATE_EMAIL);
    if ($guest && !in_array('guest',$done,true)
        && $send($order['email'],'CO-HUB payment received — '.$ref,
            "Thank you for your payment. Our team will confirm your stay separately.\n".
            "$ref\n$item × ".$order['qty']."\n$total\n".
            "CO-HUB · 38B Jalan Berangan, Bukit Bintang, 50200 Kuala Lumpur")) $done[] = 'guest';
    return [$done, in_array('team',$done,true) && (!$guest || in_array('guest',$done,true))];
}
