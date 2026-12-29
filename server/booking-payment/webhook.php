<?php
require_once __DIR__.'/notifications.php';
require_once __DIR__.'/config.php';

$status = receivePayment(file_get_contents('php://input'), $_SERVER['HTTP_X_TIMESTAMP'] ?? '',
    $_SERVER['HTTP_X_SIGNATURE'] ?? '', $webhookSecret ?? '', __DIR__.'/orders',
    'airwallex_request', fn($order) => sendReceipts($order,$notifyEmail,'mail'));
http_response_code($status);
echo $status === 200 ? 'ok' : 'error';
