<?php
// Offline only. No HTTP client, config, existing records or mail transport are loaded.
declare(strict_types=1);
require_once __DIR__.'/../server/booking-payment/notifications.php';
require_once __DIR__.'/../server/booking-payment/mailer.php';

function check(bool $pass, string $message): void {
    if (!$pass) throw new RuntimeException($message);
}
$dir = sys_get_temp_dir().'/cohub-test-'.bin2hex(random_bytes(8));
mkdir($dir,0700);
$links = $notices = [];
$intents = $linkState = [];
$request = function ($method,$path,$data = null) use (&$links,&$intents,&$linkState) {
    if ($method === 'GET' && str_starts_with($path,'/api/v1/pa/payment_intents/')) return $intents[basename($path)] ?? [404,[]];
    if ($method === 'GET' && str_starts_with($path,'/api/v1/pa/payment_links/')) return $linkState[basename($path)] ?? [404,[]];
    check($method === 'POST' && $path === '/api/v1/pa/payment_links/create','Unexpected API request');
    $links[] = $data;
    return [201,['id'=>'link-'.count($links),'url'=>'https://checkout.invalid/test']];
};
$notify = function ($order) use (&$notices) { $notices[] = $order; return [['team'],true]; };
$secret = bin2hex(random_bytes(16));
$deliver = function ($data,$type='payment_link.paid',$age=0) use ($secret,$dir,$request,$notify) {
    $body = json_encode(['name'=>$type,'data'=>$data],JSON_THROW_ON_ERROR);
    $ts = (string)((time()-$age)*1000);
    return receivePayment($body,$ts,hash_hmac('sha256',$ts.$body,$secret),$secret,$dir,$request,$notify);
};
$shop = ['currency'=>'MYR','shopPaymentsOpen'=>true];
$beer = ['age_confirmed'=>'1','product_id'=>'beer-01','format'=>'case','qty'=>'2','amount'=>'0.01','currency'=>'USD'];
$stay = ['room_code'=>'CAP1','qty'=>'1','checkin'=>'2099-01-01','checkout'=>'2099-01-02',
         'guest_name'=>'Test','guest_email'=>'test@example.invalid','guest_phone'=>'123'];
$settings = $shop + ['roomNames'=>['CAP1'=>'Single-level capsule'],'rates'=>['CAP1'=>1],'roomMaxQty'=>['CAP1'=>1]];
$reject = function ($post,$config,$code=0) use ($dir,$request) {
    try { checkout($post,$config,$dir,$request); }
    catch (DomainException $e) { check($e->getCode() === $code,'Wrong rejection'); return; }
    throw new RuntimeException('Should have been refused');
};
try {
    $reject($stay,$settings,403);
    $reject($stay,$settings+['stayPaymentsOpen'=>'true'],403);
    $reject($beer,[],403);
    $reject($beer+$stay,$settings);
    foreach (['beer-17','beer-26','beer-35','unknown','mattress'] as $id) {
        foreach (['case','single'] as $unit) $reject(['product_id'=>$id,'format'=>$unit]+$beer,$shop);
    }
    $reject(['product_id'=>'beer-34']+$beer,$shop);
    $reject(['product_id'=>'coffee-05','format'=>'250g']+$beer,$shop);
    foreach (['0','1.5','1000','-1','2x',[]] as $q) $reject(['qty'=>$q]+$beer,$shop);
    $young = array_diff_key($beer,['age_confirmed'=>1]);
    foreach (['beer-01','beer-34','beer-36'] as $id) $reject(['product_id'=>$id,'format'=>'single']+$young,$shop);
    foreach (['0','true',['1']] as $value) $reject(['age_confirmed'=>$value]+$beer,$shop);
    foreach ([['beer-37','single'],['coffee-01','1kg']] as [$id,$unit]) {
        check(orderDetails(['product_id'=>$id,'format'=>$unit]+$young,$shop)['age_confirmed'] === false,'No alcohol');
    }
    check(!$links && !glob($dir.'/*'),'Rejected orders had side effects');
    foreach ([['beer-01','case',540],['beer-01','single',48],['beer-34','single',536],
              ['coffee-01','1kg',312],['coffee-02','250g',84],['coffee-05','box10',80]] as [$id,$unit,$total]) {
        checkout(['product_id'=>$id,'format'=>$unit]+$beer,$shop,$dir,$request);
        $link = end($links);
        check($link['amount'] == $total && $link['currency'] === 'MYR' && !$link['reusable'],'Wrong link');
        check(str_starts_with($link['reference'],'COHUB-SHOP-'),'Wrong reference');
        check(str_contains($link['description'],'Lalamove') === str_starts_with($id,'coffee-'),'Delivery only for coffee');
        check(str_contains($link['description'],'8:45 am') && str_contains($link['description'],'38B Jalan Berangan'),'Pickup details');
    }
    $ref = $link['reference'];
    $path = "$dir/$ref.json";
    $before = file_get_contents($path);
    $event = ['reference'=>$ref,'id'=>'link-6','currency'=>'MYR','amount'=>'80.00'];
    check($deliver($event,'payment_link.paid',310) === 401,'Expired signature');
    check(receivePayment('{}',(string)(time()*1000),'bad',$secret,$dir,$request,$notify) === 401,'Invalid signature');
    foreach (['payment_link.paid','payment_intent.succeeded'] as $type) {
        foreach (['FM123','COHUB-SHOP-20261223-ABCD','../other',''] as $foreign) {
            check($deliver(['reference'=>$foreign]+$event,$type) === 200,'Unrelated event');
        }
    }
    foreach ([['id'=>'foreign'],['amount'=>1],['currency'=>'USD']] as $wrong) {
        check($deliver($wrong+$event) === 200,'Mismatched payment');
    }
    check(!$notices && count($links) === 6 && file_get_contents($path) === $before,'Unrelated side effects');
    check($deliver($event) === 200 && $deliver($event) === 200,'Valid notification');
    check(count($notices) === 1 && $notices[0]['type'] === 'shop' &&
          json_decode(file_get_contents($path),true)['status'] === 'paid','Duplicate or missing receipt');
    checkout($stay,$settings+['stayPaymentsOpen'=>true],$dir,$request);
    check($deliver(['reference'=>end($links)['reference'],'id'=>'link-7','amount'=>1]+$event) === 200,'Stay');
    // Real messages, fake transport. Failures must be retried without repeating delivered mail.
    $mail = $down = [];
    $transport = function ($to,$subject,$body) use (&$mail,&$down) {
        if (in_array($to,$down,true)) return false;
        $mail[] = [$to,$subject,$body];
        return true;
    };
    $notify = fn($order) => sendReceipts($order,'team@example.invalid',$transport,fn($id) => shopperContact($id,$request));
    $deliver = function ($data,$type='payment_link.paid') use ($secret,$dir,$request,$notify) {
        $body = json_encode(['name'=>$type,'data'=>$data],JSON_THROW_ON_ERROR);
        $ts = (string)(time()*1000);
        return receivePayment($body,$ts,hash_hmac('sha256',$ts.$body,$secret),$secret,$dir,$request,$notify);
    };
    $read = fn($ref) => json_decode(file_get_contents("$dir/$ref.json"),true);
    ini_set('error_log','/dev/null');

    checkout($beer,$shop,$dir,$request);
    $ref = end($links)['reference'];
    $intents['int-8'] = [200,['customer'=>['name'=>"Ann\r\nBcc: x@example.invalid",'phone_number'=>'+60 1','email'=>'ann@example.invalid']]];
    $event = ['reference'=>$ref,'id'=>'link-8','currency'=>'MYR','amount'=>540,'latest_successful_payment_intent_id'=>'int-8'];
    $down = ['team@example.invalid'];
    check($deliver($event) === 503 && $read($ref)['status'] === 'paid' && !isset($read($ref)['notified_at']),'Failed mail must ask for redelivery');
    $down = [];
    check($deliver($event) === 200 && $deliver($event) === 200 && count($mail) === 1,'Retry once, then stop');
    check(isset($read($ref)['notified_at']) && str_contains($mail[0][1],'老司机IPA') && str_contains($mail[0][2],'到店自取') && str_contains($mail[0][2],'+60 1')
        && str_contains($mail[0][2],$ref),'Team message content');

    // Same payment reported only by its intent, with the reference inside the title.
    checkout($beer,$shop,$dir,$request);
    $ref = end($links)['reference'];
    $paid = ['id'=>'link-9','reference'=>$ref,'currency'=>'MYR','amount'=>540,'status'=>'UNPAID'];
    $linkState['link-9'] = [200,$paid];
    $event = ['id'=>'int-9','payment_link_id'=>'link-9','merchant_order_id'=>end($links)['title']];
    check($deliver($event,'payment_intent.succeeded') === 503,'Link not settled yet');
    $linkState['link-9'] = [200,['status'=>'PAID','latest_successful_payment_intent_id'=>'int-9']+$paid];
    check($deliver(['id'=>'int-x']+$event,'payment_intent.succeeded') === 200 && count($mail) === 1,'Other intent');
    check($deliver($event,'payment_intent.succeeded') === 200 && count($mail) === 2,'Intent event');
    check(str_contains($mail[1][2],'请在 Airwallex 按订单号查看'),'Contact lookup failure must not block mail');

    // Stay receipts: a guest failure does not repeat the team message.
    $mail = [];
    checkout($stay,$settings+['stayPaymentsOpen'=>true],$dir,$request);
    check(!str_contains(end($links)['description'],'pickup'),'Stay has no pickup');
    $event = ['reference'=>end($links)['reference'],'id'=>'link-10','currency'=>'MYR','amount'=>1];
    $down = ['test@example.invalid'];
    check($deliver($event) === 503 && count($mail) === 1,'Guest failure');
    $down = [];
    check($deliver($event) === 200 && count($mail) === 2 && str_contains($mail[1][2],'38B Jalan Berangan'),'Receipt routing');

    $raw = mailMessage('a@example.invalid','b@example.invalid',"x\r\nBcc: c@example.invalid","y\r\nBcc: c@example.invalid");
    check(!str_contains($raw,'Bcc'),'Header injection');
    check(mailSettings($dir.'/none') === [] && smtpSend([],'b@example.invalid','x','y') === false,'Missing settings');
    echo "PASS switches, amounts, formats, signatures, unrelated events, duplicates, retries and receipts\n";
} finally {
    foreach (glob($dir.'/*') as $file) unlink($file);
    rmdir($dir);
}
