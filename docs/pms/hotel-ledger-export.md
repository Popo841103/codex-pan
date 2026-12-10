# Hotel ledger export (test)

Trial read API for a hotel ledger. This is the PMS test system. It is not a closed finance feed and it is not a substitute for the in-app reports.

`GET /api/finance/v1/hotel-ledger` is separate from `GET /api/readonly/v1/ops`. The ops route stays counts only and is the only route that allows cross-origin reads from `https://hub.jovianhome.com`. This export sets no CORS headers.

## Request

`PMS_FINANCE_API_KEY` is read when the process starts. If it is unset or empty, every method on this path returns **503** `{ "error": "disabled" }`.

When it is set, send the same value in `Authorization: Bearer` or `X-PMS-Finance-Key` (if both are sent, both must match). Comparison hashes both strings and uses a constant-time compare. A missing or wrong key is **401**. The key is not accepted on the query string. A staff session cookie does not authorize this route.

| Query | Meaning |
|---|---|
| `p` | Store id. Required. Same id as `?p=` on the ops route. |
| `from`, `to` | Inclusive dates `YYYY-MM-DD`. At most 366 days. |
| `month` | `YYYY-MM`. Sets that calendar month. Do not also pass a different `from`/`to`. |
| `basis` | `stay_night` (default) or `check_in`. |

`stay_night` recognizes each room night on its own date. `check_in` recognizes the whole stay on the check-in date, and only when that date is inside the range.

## Response

`data` is `test-only`. `amountUnit` is `sen` (100 sen = RM 1). `currency` on each entry is `RM`.

Each item in `entries` has: `date`, `ledger` (`hotel`), `category` (`receivable`, `received`, or `commission`), `channel`, `amount`, `currency`, `source` (`pms` or `smartorder`), `note`.

`daily` and `monthly` roll those entries up by channel. `commission` is JSON `null` when any contributing stay has no recorded commission. A recorded zero stays `0`.

Channels are `Booking`, `Agoda`, `Trip` (stored source `tripcom`), `Airbnb`, and `direct/other` (direct, walk-in, and every other source).

## Where the numbers come from

Room charge is the stay's nightly room amounts. Recorded payments minus refunds are spread across those nights (`stay_night`) or placed on the check-in date (`check_in`). The payment's own business date is not a column in this export.

Commission is `commission.amount` on the stay, or the latest `commissionCorrections[].correctedAmount` when a correction exists. A configured commission percent and `commission.expected` are not used.

SmartOrder-mirrored stays (`external.provider` `smartorder`, not released) are `source: "smartorder"`. Native stays, released mirrors, and Nobeds mirrors are `source: "pms"`.

A native stay and a SmartOrder mirror are one stay when the channel, OTA order number, and stay dates match, and the room ids do not point at two different rooms. Room charge prefers the mirror. Payments prefer the native stay when it has any. Commission prefers the native stay when an amount is recorded. Two rooms that share an OTA order number stay separate. Two native stays with no mirror are both counted. A date change is not treated as the same stay.

Cancelled stays and boxed confirmed stays are omitted. Deposits, extras, taxes, cancellation penalties, and AR transfers are not room revenue.

## Not in this export

See `gaps` on the JSON for the same list:

- Commission the stay does not store (including anything SmartOrder sync does not import).
- Expected commission from a rate.
- Cash receipt date as its own recognition.
- Deposits, extras, taxes, penalties, AR, and payments sitting only on a cancelled stay.
- Channels outside Booking, Agoda, Trip, and Airbnb, except as `direct/other`.
- Deduping two native stays, or a mirror and a native stay whose dates differ.
- Guest names, room numbers, and property names.

Amounts in automated tests are example sen, not room prices.
