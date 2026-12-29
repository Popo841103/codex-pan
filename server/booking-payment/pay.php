<?php
require_once __DIR__.'/payment.php';
require_once __DIR__.'/config.php';

header('Cache-Control: no-store');
header('Content-Type: application/json');
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    exit;
}
try {
    $settings = ['currency'=>$currency ?? '', 'rates'=>$rates ?? [],
                 'roomNames'=>$roomNames ?? [], 'roomMaxQty'=>$roomMaxQty ?? []];
    $settings['stayPaymentsOpen'] = $stayPaymentsOpen ?? false;
    $settings['shopPaymentsOpen'] = $shopPaymentsOpen ?? false;
    $url = checkout($_POST, $settings, __DIR__.'/orders', 'airwallex_request');
    if (array_key_exists('product_id', $_POST)) echo json_encode(['url'=>$url]);
    else header('Location: '.$url, true, 303);
} catch (DomainException $e) {
    http_response_code($e->getCode() === 403 ? 403 : 400);
    echo '{"error":"unavailable"}';
} catch (Throwable $e) {
    http_response_code(503);
    echo '{"error":"unavailable"}';
}
