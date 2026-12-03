# Official-site booking payment backend (source backup only)

These files are a sanitized source backup of the COHUB official-site booking payment scripts. They are **not** part of the `cohub-website` static release, and must not be packed or deployed by the website workflow.

Included:

- `pay.php`
- `webhook.php`
- `confirm.php`

Not included (must stay on the server only):

- `config.php` and any backups of it
- `token.json`
- `webhooks.log`
- anything under `orders/`

Credentials and room rates are read from `config.php` on the server via `require`. This backup contains only placeholder checks such as `PASTE_CLIENT_ID_HERE`, not real secrets. Do not add secrets, tokens, API keys, or order data to this directory or to this public repository.

Accommodation booking is not open. Backing up these files must not be used to deploy a payment form or reopen bookings.

Intended repo path: `server/booking-payment/` on a branch from `cohub-website`. Do not add this path to the website release allowlist.
