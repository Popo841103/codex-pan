<?php
declare(strict_types=1);

function orderDetails(array $post, array $settings): array {
    $shop = array_key_exists('product_id', $post);
    if ($shop && array_intersect(['room_code','checkin','checkout'],array_keys($post))) {
        throw new DomainException('Mixed order types');
    }
    if (($settings[$shop ? 'shopPaymentsOpen' : 'stayPaymentsOpen'] ?? false) !== true) {
        throw new DomainException('Closed', 403);
    }
    $qty = $post['qty'] ?? '';
    if (!is_string($qty) || !preg_match('/^[1-9][0-9]{0,2}$/D', $qty)) {
        throw new DomainException('Invalid quantity');
    }
    $qty = (int)$qty;
    if ($shop) {
        $id = $post['product_id'];
        $format = $post['format'] ?? '';
        $catalogue = json_decode(file_get_contents(__DIR__.'/catalogue.json'), true, 512, JSON_THROW_ON_ERROR);
        $unit = is_string($id) && is_string($format) ? ($catalogue[$id][$format] ?? null) : null;
        if (!is_int($unit) || $unit <= 0) throw new DomainException('Unlisted option');
        // Only coffee and the alcohol-free soda may be sold without the buyer confirming they are 21 or older.
        $adult = !str_starts_with($id,'coffee-') && $id !== 'beer-37';
        if ($adult && ($post['age_confirmed'] ?? '') !== '1') throw new DomainException('Age not confirmed');
        return ['type'=>'shop', 'age_confirmed'=>$adult, 'product_id'=>$id, 'format'=>$format, 'qty'=>$qty,
                'unit_cents'=>$unit, 'cents'=>$unit * $qty, 'description'=>"$id / $format × $qty"];
    }

    $room = $post['room_code'] ?? '';
    if (!is_string($room) || !isset($settings['roomNames'][$room], $settings['rates'][$room])
        || $qty > ($settings['roomMaxQty'][$room] ?? 0) || $settings['rates'][$room] <= 0) {
        throw new DomainException('Invalid room');
    }
    foreach (['checkin','checkout','guest_name','guest_email','guest_phone'] as $key) {
        if (!is_string($post[$key] ?? null) || trim($post[$key]) === '' || preg_match('/[\r\n]/', $post[$key])) {
            throw new DomainException('Invalid details');
        }
    }
    $checkin = $post['checkin'];
    $checkout = $post['checkout'];
    $zone = new DateTimeZone('Asia/Kuala_Lumpur');
    $start = DateTimeImmutable::createFromFormat('!Y-m-d', $checkin, $zone);
    $end = DateTimeImmutable::createFromFormat('!Y-m-d', $checkout, $zone);
    if (!$start || !$end || $start->format('Y-m-d') !== $checkin || $end->format('Y-m-d') !== $checkout
        || $start < new DateTimeImmutable('today', $zone) || $end <= $start || $start->diff($end)->days > 60) {
        throw new DomainException('Invalid dates');
    }
    $nights = $start->diff($end)->days;
    $name = trim($post['guest_name']);
    $email = trim($post['guest_email']);
    $phone = trim($post['guest_phone']);
    if (strlen($name)>100 || strlen($phone)>30 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        throw new DomainException('Invalid contact');
    }
    $roomName = $settings['roomNames'][$room];
    return compact('room','roomName','checkin','checkout','nights','qty','name','email','phone') +
        ['type'=>'stay', 'cents'=>(int)round($settings['rates'][$room]*100)*$qty*$nights,
         'description'=>"$roomName × $qty, $checkin – $checkout"];
}

// Drinks from the beer range stay pickup only until the licence and the age check at the door are settled.
function isDeliverable(string $productId): bool {
    return str_starts_with($productId,'coffee-');
}

function checkout(array $post, array $settings, string $dir, callable $request): string {
    $order = orderDetails($post, $settings);
    if (($settings['currency'] ?? '') !== 'MYR' || $order['cents'] <= 0 || !is_writable($dir)) {
        throw new RuntimeException('Check configuration');
    }
    $prefix = $order['type'] === 'shop' ? 'COHUB-SHOP-' : 'COHUB-';
    $ref = $prefix.date('Ymd').'-'.strtoupper(bin2hex(random_bytes(16)));
    $order += ['refNo'=>$ref, 'currency'=>'MYR', 'amount'=>number_format($order['cents']/100,2,'.',''),
               'created'=>date('c'), 'status'=>'pending_payment'];
    // The hosted page is all the shopper sees around payment, so it carries the pickup details.
    $pickup = $order['type'] === 'shop' ? ' · Self-pickup Tue–Thu and Sun 8:45 am – 9:00 pm, Fri and Sat 8:45 am – 10:00 pm, closed Monday, at CO-HUB, 38B Jalan Berangan, '
        .'Bukit Bintang, 50200 Kuala Lumpur. Show your payment confirmation. '
        .(isDeliverable($order['product_id']) ? 'Lalamove delivery: WhatsApp +60 17-849 7319, fee paid separately.' : 'Delivery not included.') : '';
    [$code,$link] = $request('POST', '/api/v1/pa/payment_links/create', [
        'reusable'=>false, 'title'=>'CO-HUB '.$order['type'].' — '.$ref, 'description'=>$order['description'].$pickup,
        'amount'=>$order['cents']/100, 'currency'=>'MYR', 'reference'=>$ref,
        'metadata'=>['order_ref'=>$ref, 'order_type'=>$order['type']],
        'expires_at'=>gmdate('Y-m-d\TH:i:s\Z', time()+1800),
        'collectable_shopper_info'=>['phone_number'=>true, 'message'=>false],
    ]);
    if (!in_array($code,[200,201],true) || empty($link['id']) || !is_string($link['id'])
        || !filter_var($link['url'] ?? '', FILTER_VALIDATE_URL) || parse_url($link['url'],PHP_URL_SCHEME) !== 'https') {
        throw new RuntimeException('Payment unavailable');
    }
    $order['payment_link_id'] = $link['id'];
    $json = json_encode($order, JSON_THROW_ON_ERROR);
    // Never release the hosted URL until the matching local order is durable.
    if (file_put_contents("$dir/$ref.json", $json, LOCK_EX) !== strlen($json)) {
        throw new RuntimeException('Storage unavailable');
    }
    return $link['url'];
}

function orderPath(string $dir, $ref): ?string {
    if (!is_string($ref) || !preg_match('/^COHUB-(?:SHOP-)?[0-9]{8}-(?:[A-F0-9]{4}|[A-F0-9]{32})$/D', $ref)) return null;
    $path = "$dir/$ref.json";
    return is_file($path) ? $path : null;
}

function belongsToSite($order, string $ref): bool {
    if (($order['refNo'] ?? null) !== $ref || empty($order['payment_link_id'])) return false;
    if (str_starts_with($ref,'COHUB-SHOP-')) {
        return ($order['type'] ?? '') === 'shop' && isset($order['product_id'],$order['format']);
    }
    return ($order['type'] ?? 'stay') === 'stay' && isset($order['room'],$order['roomName']);
}
