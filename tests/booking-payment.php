<?php
// Offline only. No HTTP client, config, existing records or mail transport are loaded.
declare(strict_types=1);
require_once __DIR__.'/../server/booking-payment/notifications.php';

function check(bool $pass, string $message): void {
    if (!$pass) throw new RuntimeException($message);
}
$dir = sys_get_temp_dir().'/cohub-test-'.bin2hex(random_bytes(8));
mkdir($dir,0700);
$links = $notices = [];
$request = function ($method,$path,$data = null) use (&$links) {
    check($method === 'POST' && $path === '/api/v1/pa/payment_links/create','Unexpected API request');
    $links[] = $data;
    return [201,['id'=>'link-'.count($links),'url'=>'https://checkout.invalid/test']];
};
$notify = function ($order) use (&$notices) { $notices[] = $order; };
$secret = bin2hex(random_bytes(16));
$deliver = function ($data,$type='payment_link.paid',$age=0) use ($secret,$dir,$request,$notify) {
    $body = json_encode(['name'=>$type,'data'=>$data],JSON_THROW_ON_ERROR);
    $ts = (string)((time()-$age)*1000);
    return receivePayment($body,$ts,hash_hmac('sha256',$ts.$body,$secret),$secret,$dir,$request,$notify);
};
$shop = ['currency'=>'MYR','shopPaymentsOpen'=>true];
$beer = ['product_id'=>'beer-01','format'=>'case','qty'=>'2','amount'=>'0.01','currency'=>'USD'];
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
    check(!$links && !glob($dir.'/*'),'Rejected orders had side effects');
    foreach ([['beer-01','case',540],['beer-01','single',48],['beer-34','single',536],
              ['coffee-01','1kg',312],['coffee-02','250g',84],['coffee-05','box10',80]] as [$id,$unit,$total]) {
        checkout(['product_id'=>$id,'format'=>$unit]+$beer,$shop,$dir,$request);
        $link = end($links);
        check($link['amount'] == $total && $link['currency'] === 'MYR' && !$link['reusable'],'Wrong link');
        check(str_starts_with($link['reference'],'COHUB-SHOP-'),'Wrong reference');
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
    $mail = [];
    foreach ($notices as $order) sendReceipts($order,'team@example.invalid',
        function ($to,$subject,$body) use (&$mail) { $mail[] = $body; });
    check(count($mail) === 3 && str_contains(end($mail),'38B Jalan Berangan'),'Receipt routing');
    echo "PASS switches, amounts, formats, signatures, unrelated events, duplicates and receipts\n";
} finally {
    foreach (glob($dir.'/*') as $file) unlink($file);
    rmdir($dir);
}
