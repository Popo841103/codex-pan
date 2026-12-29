#!/usr/bin/env bash
# Run as root on the website server, from a checkout of cohub-website.
# Installs the payment notification files and payment.php (pickup details on the hosted page). Never touches config.php or orders/.
set -euo pipefail
umask 077
SRC=$(cd "$(dirname "$0")" && pwd)
LIVE=${COHUB_BOOKING_DIR:-/var/www/cohub/booking}
CONF=${COHUB_NOTIFY_CONF:-/etc/cohub/notify.php}
BACKUPS=${COHUB_BACKUP_DIR:-/var/backups/cohub}
BASES=(fa8112f 154d1ee cf7dbbc 94e423a f1f5b87)   # installed on 2026-12-29, then later repository versions
FILES=(payment.php notifications.php webhook.php mailer.php catalogue-names.json)

[[ -f $LIVE/config.php && -d $LIVE/orders ]] || { echo "STOP: $LIVE is not the booking backend"; exit 1; }
php -r 'exit(in_array("smtps",curl_version()["protocols"],true) && function_exists("mb_encode_mimeheader") ? 0 : 1);' ||
  { echo 'STOP: PHP needs the curl (with smtps) and mbstring extensions'; exit 1; }
for f in "${FILES[@]}"; do [[ $f != *.php ]] || php -l "$SRC/$f" >/dev/null; done

# Stop if someone edited the live files after that version.
for f in payment.php notifications.php webhook.php; do
  cmp -s "$LIVE/$f" "$SRC/$f" && continue
  known=
  for base in "${BASES[@]}"; do
    git -C "$SRC" show "$base:server/booking-payment/$f" | cmp -s - "$LIVE/$f" && known=1
  done
  [[ $known ]] || { echo "STOP: live $f differs from the repository. Nothing was changed."; exit 1; }
done

OWNER=$(stat -c %U "$LIVE/orders")
GROUP=$(id -gn "$OWNER")
if [[ ! -f $CONF ]]; then
  read -rp 'Gmail address that sends the notice: ' MAIL_USER
  read -rp 'Address that receives it (empty = notifyEmail in config.php): ' MAIL_TO
  read -rsp 'Gmail app password (16 letters, hidden): ' MAIL_PASS; echo
  install -d -m 750 -o root -g "$GROUP" "$(dirname "$CONF")"
  MAIL_USER=$MAIL_USER MAIL_TO=$MAIL_TO MAIL_PASS=$MAIL_PASS php -r '
    $c=["username"=>trim(getenv("MAIL_USER")),"password"=>str_replace(" ","",getenv("MAIL_PASS"))];
    if (trim(getenv("MAIL_TO"))!=="") $c["to"]=trim(getenv("MAIL_TO"));
    echo "<?php\nreturn ".var_export($c,true).";\n";' > "$CONF"
  unset MAIL_PASS
  chown root:"$GROUP" "$CONF"; chmod 640 "$CONF"
fi

# Prove delivery with the new code before replacing anything. Sends one test message to the team address.
echo 'Sending one test message...'
# The web account must be able to read the code, so test from a readable copy.
TRIAL=$(mktemp -d); trap 'rm -rf -- "$TRIAL"' EXIT
chmod 755 "$TRIAL"; install -m 644 "$SRC/mailer.php" "$TRIAL/mailer.php"
runuser -u "$OWNER" -- php -r '
  require $argv[1]; require $argv[2]."/config.php"; $m=mailSettings($argv[3]);
  exit(smtpSend($m,$m["to"] ?? $notifyEmail ?? "","COHUB 付款通知测试","这是一封测试邮件。收到即表示付款通知可以送达。") ? 0 : 1);
' "$TRIAL/mailer.php" "$LIVE" "$CONF" ||
  { echo "STOP: test message failed. Live files unchanged. To re-enter the mailbox, delete $CONF and run again."; exit 1; }

BACKUP=$BACKUPS/booking-notify-$(date -u +%Y%m%dT%H%M%SZ)
mkdir -p "$BACKUP"
for f in payment.php notifications.php webhook.php; do cp -p "$LIVE/$f" "$BACKUP/"; done
# webhook.php goes last because it needs the others.
for f in mailer.php catalogue-names.json payment.php notifications.php webhook.php; do
  install -m 644 "$SRC/$f" "$LIVE/.$f.new" && mv "$LIVE/.$f.new" "$LIVE/$f"
done
echo "Installed. Backup: $BACKUP"
echo "To undo: cp -p $BACKUP/*.php $LIVE/"
