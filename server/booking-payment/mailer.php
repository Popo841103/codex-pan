<?php
declare(strict_types=1);

// Private settings live outside the web root and outside this repository. See README.
function mailSettings(string $file = '/etc/cohub/notify.php'): array {
    $settings = is_readable($file) ? require $file : null;
    return is_array($settings) ? $settings : [];
}

function mailMessage(string $from, string $to, string $subject, string $body): string {
    // Encoded subject and base64 body keep order data from adding headers.
    return implode("\r\n", [
        'Date: '.date(DATE_RFC2822),
        'Message-ID: <'.bin2hex(random_bytes(16)).'@'.substr(strrchr($from,'@'),1).'>',
        "From: CO-HUB <$from>",
        "To: <$to>",
        'Subject: '.mb_encode_mimeheader($subject,'UTF-8','B',"\r\n"),
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: base64',
        '', chunk_split(base64_encode($body)),
    ]);
}

function smtpSend(array $settings, string $to, string $subject, string $body): bool {
    $from = $settings['username'] ?? '';
    if (!filter_var($from,FILTER_VALIDATE_EMAIL) || !filter_var($to,FILTER_VALIDATE_EMAIL)
        || empty($settings['password'])) {
        error_log('CO-HUB notification: mail settings missing or incomplete');
        return false;
    }
    $stream = fopen('php://temp','r+');
    fwrite($stream,mailMessage($from,$to,$subject,$body));
    rewind($stream);
    $curl = curl_init($settings['server'] ?? 'smtps://smtp.gmail.com:465');
    curl_setopt_array($curl,[
        CURLOPT_USERNAME=>$from, CURLOPT_PASSWORD=>$settings['password'],
        CURLOPT_MAIL_FROM=>"<$from>", CURLOPT_MAIL_RCPT=>["<$to>"],
        CURLOPT_UPLOAD=>true, CURLOPT_READFUNCTION=>fn($c,$s,$length)=>(string)fread($stream,$length),
        CURLOPT_USE_SSL=>CURLUSESSL_ALL, CURLOPT_CONNECTTIMEOUT=>5, CURLOPT_TIMEOUT=>12,
        CURLOPT_RETURNTRANSFER=>true,
    ]);
    $sent = curl_exec($curl) !== false;
    // Codes only. Never log the recipient, message or password.
    if (!$sent) error_log('CO-HUB notification: SMTP failed, curl '.curl_errno($curl).
        ', reply '.curl_getinfo($curl,CURLINFO_RESPONSE_CODE));
    return $sent;
}
