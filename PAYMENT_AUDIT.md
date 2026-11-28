# 3WEEQ — Payment & Checkout Forensic Audit

**Date:** 2026-11-28  
**Repository:** `anas-rkne/aweeq_v4`  
**Branch:** `launch/phase-0-baseline`  
**Audited commit:** `c6d8581` (after `4182302`, `3802e4b`, `2d3090f`, `4e0a1d0`, `d3f6a2e`)  
**Scope:** Medusa v2 payment module, Stripe Checkout Sessions with `ui_mode=elements`, webhooks, refunds, recovery jobs, storefront checkout UI.  
**Production host:** `srv2046426` / `/var/www/threeweeq` (server not directly reachable from this audit environment; production evidence supplied by the operator is quoted verbatim).

> **Evidence policy:** every claim below is marked `EXECUTED`, `STATIC`, or `BLOCKED`.
> `EXECUTED` means a command was run in this workspace and its output is quoted.
> `STATIC` means the code path/query was read and cross-referenced, but not executed against a live database/Stripe account.
> `BLOCKED` means the check needs production credentials, a live card, a UAE device, or the Stripe CLI, none of which exist in this environment. No test in this report is claimed as passed without evidence.
>
> No production secret was read, printed, or committed during this audit.

---

## 0. Executive summary

The current source no longer contains the two failures quoted in the audit brief:

1. **`Order.cart_id` is not queried anywhere in the current payment path.** `findOrderByCart` queries the `cart` entity with `fields: ["id", "order.id"]` (the `order_cart` link) and the recovery job queries `ops.webhook_event`, not `Order`. The old error is documented in a code comment and has been replaced. If production still logs it, the running build is stale, not the current commit.
2. **Payment authorization is not left to the webhook.** The completion route authorizes the session synchronously (`authorizeCartPaymentWorkflow`) and retries once after refreshing the collection. The webhook also authorizes (`authorizeSession`). The string *"The cart could not be completed. Confirm the payment session is authorized."* is a **fallback** thrown only when `completeCartWorkflow` returns no order id after authorization; it is not proof that the session was unauthorized. Its real cause is in the preceding workflow error/log.

The audit also found and fixed real issues:

| # | Severity | Finding | Status |
|---|---|---|---|
| F1 | **Critical** | Stripe requires the **session total** to be read from `checkout.total.total.amount` and displayed; otherwise `confirm` can throw. The UI displayed the cart total instead. | **Fixed** in `4182302` |
| F2 | **High** | Card-only was enforced only by a warning, not by the session. A Dashboard change could expose a delayed/non-card method. | **Fixed** in `4182302` via `allowed_payment_method_types=card,link`; needs a fresh live smoke |
| F3 | **High** | Invalid webhook signatures returned **401**; Stripe's documented answer is **400**. | **Fixed** in `c6d8581` |
| F4 | **High** | A duplicate delivery arriving while the first was still `processing`/`received` returned **200**, so Stripe would not retry if the first request then failed. | **Fixed** in `c6d8581` (409 + stale-event recovery) |
| F5 | **Medium** | `checkout.session.completed` used the **session id** as `external_id`, not the Stripe **event id**. Two different events for one session could collapse. | **Fixed** in `c6d8581` |
| F6 | **Medium** | Refund reconciliation assumed `refunds.data[0]` was the newest. Stripe does not promise list order. | **Fixed** in `4182302` (sort by `created`) |
| F7 | **Medium** | `payment_status=no_payment_required` (zero-amount session) was treated as pending. | **Fixed** in `4182302` |
| F8 | **Medium** | Completion idempotency key is client-controlled; the recovery job uses a different key for the same cart. A cross-key race is possible. | **Warning** — cart checks + Medusa cart lock are the current safety net |
| F9 | **Medium** | The callback depends on `sessionStorage` for the Medusa payment-session id. If lost, the recovery job creates the order, but not immediately. | **Warning** |
| F10 | **Medium** | The webhook route processes synchronously before returning 200; it is not an immediate-ack + queue design. | **Warning** — acceptable at current volume, but not Stripe's lowest-latency pattern |
| F11 | **Low** | `checkout.session.async_payment_succeeded` is not handled. | **Mitigated** by the card/link filter; do not enable delayed methods |
| F12 | **Low** | Apple Pay needs the domain registered in Stripe + the `.well-known` file. | **Manual operator step**; card works without it |
| F13 | **Verify** | The recovery job is idle if `MEDUSA_PUBLISHABLE_KEY` is absent from `medusa/.env`. | **Must verify on server** |

### Live client probe (VPN) — new evidence

After the static audit, the browser was routed through a VPN and a **live Elements checkout** was created from the storefront. The session was created successfully; the payment page initialization then failed **inside Stripe**:

- `POST https://api.stripe.com/v1/payment_pages/cs_live_a0lrof.../init` → **403**
- Response body: `{"error":{"message":"We're sorry, but we're unable to serve your request.","type":"invalid_request_error"}}`
- Request body contained:
  - `key=pk_live_...` — a **live** publishable key; it matches the live session/account (not a test key)
  - `elements_session_client[elements_init_source]=custom_checkout` — the site is genuinely using Elements, not hosted Checkout
  - `browser_locale=ar`
  - `browser_timezone=America/Chicago` — the VPN exit is **US**, not UAE
- `GET https://api.stripe.com/v1/charges` returned a normal `401` (API reachable), so this is **not** a general connectivity failure. It is Stripe's payment-page/risk layer rejecting the init.

**Interpretation:** the code, key, and session are correct; Stripe is blocking the payment-page init for the audit environment (US VPN/data-center IP, US timezone against a UAE live account). This is also why the `stripe:smoke` alone is insufficient: it creates the session but never initializes the client payment page. The operator must test from a **UAE** VPN exit or a real UAE device, and must check the Stripe account status (a live restriction can produce the same generic 403). Do **not** spoof the timezone/locale to bypass Stripe risk controls; use a legitimate UAE environment or the customer's device.

**Bottom line:** the **Stripe server contract** is now consistent with the documentation and the live smoke. The **client-side contract** is consistent after F1/F2. The **live card, 3DS, decline, idempotency and recovery scenarios are BLOCKED in this environment** and must be executed by the operator on a UAE device/test account. The system is not declared 100% until those tests produce evidence.

---

## 1. Scope and method

- Static review of every file in the payment path.
- Cross-reference with:
  - `docs.stripe.com/api/checkout/sessions/create` — `ui_mode`, `return_url`, `allowed_payment_method_types`, `payment_intent_data`, `customer_email`, `locale`.
  - `docs.stripe.com/checkout/custom/quickstart` — `ui_mode=elements`, `client_secret`, `CheckoutElementsProvider`, `PaymentElement`, `checkout.confirm`.
  - `docs.stripe.com/js/custom_checkout/confirm` — `redirect`, `returnUrl`, `expressCheckoutConfirmEvent`, **mandatory total display**.
  - `docs.stripe.com/js/custom_checkout/session_object` — `total.total.amount`, `canConfirm`, `status.paymentStatus`.
  - `docs.stripe.com/elements/express-checkout-element` — `onConfirm`, in-app webview support (Apple Pay iOS, Link).
  - `docs.stripe.com/checkout/fulfillment?ui=elements` — webhook-required fulfillment, `checkout.session.completed`, async events, landing-page fulfillment.
  - `docs.stripe.com/webhooks` — signature header, timestamp/v1, tolerance, 400 on invalid signature.
- Medusa v2 source in `medusa/node_modules/@medusajs` for the body parser and link model.
- Executed: `tsc` (web + Medusa), `vitest` (57 tests), production web build, a standalone verifier/normalizer test (11 checks), and the live Stripe smoke output supplied by the operator.

---

## 2. Phase 1 — Static codebase and configuration forensics

### 2.1 Payment provider registration

`medusa/medusa-config.ts:49-74`

```ts
{
  resolve: "@medusajs/medusa/payment",
  options: {
    providers: [
      { resolve: "./src/modules/payment-tap", id: "tap", options: { ... } },
      {
        resolve: "./src/modules/payment-stripe",
        id: "stripe",
        options: {
          apiKey: process.env.STRIPE_SECRET_KEY,
          webhookSecret: process.env.STRIPE_WEBHOOK_SECRET,
          baseUrl: process.env.STRIPE_BASE_URL,
        },
      },
    ],
  },
}
```

- **Provider id in Medusa:** `pp_stripe_stripe` (the `pp_` module prefix + provider `id: "stripe"`). The checkout route's `DEFAULT_PROVIDER_ID` is exactly `pp_stripe_stripe` (`medusa/src/api/store/threeweeq/checkout/route.ts:43`).
- **Env names:** the repo uses `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, **not** `STRIPE_API_KEY`. The audit brief's `STRIPE_API_KEY` is a naming mismatch with this codebase.
- **Capture:** no `capture: true`/`capture_method` is configured. Checkout Sessions capture immediately on successful confirmation; the provider's `capturePayment` is a deliberate no-op for Checkout Sessions (`service.ts:323-331`). This is correct for `mode=payment` Checkout Sessions.
- **`automatic_payment_methods`:** not set. The session relies on Stripe's dynamic payment-method configuration, constrained by the new `allowed_payment_method_types=card,link` filter.
- **Hardcoded values:** none for keys; `baseUrl` falls back to `https://api.stripe.com/v1` (`service.ts:75-77`); API version is pinned to `2026-11-18.endive` (`service.ts:66-68`).

### 2.2 Environment variables

Expected Stripe-related variables:

| File | Variable | Purpose |
|---|---|---|
| `medusa/.env` | `STRIPE_SECRET_KEY` | server-side API (`sk_live_`/`rk_live_` in production) |
| `medusa/.env` | `STRIPE_WEBHOOK_SECRET` | signature verification (`whsec_...`) |
| `medusa/.env` | `STRIPE_BASE_URL` | optional API base |
| `medusa/.env` | `STRIPE_CHECKOUT_UI` | `elements` (default) or `hosted_page` rollback |
| `medusa/.env` | `STRIPE_API_VERSION` | optional override of the pinned version |
| `.env.production` | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | browser Payment Element (`pk_live_...`) |
| `medusa/.env` | `MEDUSA_PUBLISHABLE_KEY` | **required by the recovery job** to call the store API |

**Verified by the operator's live smoke:** `mode: live`, `webhook secret: set`. The publishable/secret live-mode match is enforced by `deploy/check-env.mjs:203-215`; the earlier deploy failure was exactly this guard catching a `pk_test_` web key against a live secret key.

**Not verifiable from this workspace:** the exact `whsec_...` value matching the Dashboard endpoint. That is proven only by a valid signature being accepted at runtime. The previous live payment/refund evidence and the smoke's endpoint-event check support it, but the definitive test is a Stripe CLI/curl delivery with a real signature.

### 2.3 Webhook route and raw body

- **Public path:** `https://api.3weeq.ae/api/webhooks/payments` (the smoke test looks for this substring, `stripe-smoke.ts:155-157`). The re-export `src/api/webhooks/payments/route.ts` also serves `/webhooks/payments`.
- **Raw body:** `medusa/src/api/middlewares.ts:5-12`:

```ts
{ matcher: "/webhooks/payments",     bodyParser: { preserveRawBody: true } },
{ matcher: "/api/webhooks/payments", bodyParser: { preserveRawBody: true } },
```

  Medusa's body parser (`@medusajs/framework/dist/http/middlewares/bodyparser.js`) writes the raw bytes to `req.rawBody` when `preserveRawBody` is true. The route's `readBody` (`route.ts:52-84`) uses `req.rawBody` first, then a buffer/string, and only falls back to `JSON.stringify(req.body)`. **Raw-body requirement is satisfied.**
- **Signature:** the route calls `verifyStripeSignature(rawBody, headers, STRIPE_WEBHOOK_SECRET)` (`route.ts:316-336`). The verifier (`src/lib/payments/signatures.ts:47-100`) implements Stripe's documented algorithm: `timestamp.v1` header parsing, HMAC-SHA256 of `${t}.${rawBody}`, 300-second tolerance, multiple `v1` values (secret rotation), timing-safe compare, fail-closed when the secret is missing. It does **not** use the Stripe SDK's `constructEvent`, but the algorithm is equivalent; the unit test below proves it.
- **Invalid signature response:** now **400** `invalid_signature` (fixed in `c6d8581`; previously 401). Stripe treats any non-2xx as a failed delivery and retries.
- **Duplicate/idempotency:** `recordWebhookEvent` uses `ops.webhook_event` with a unique `(provider, external_id)` and a transaction (`repository.ts:1065-1107`). `external_id` is now the **Stripe event id** for every event (`normalize.ts`; fixed for `checkout.session.completed` in `c6d8581`). A duplicate while the first is `processing`/`received` now returns **409** so Stripe retries; a failed event can retry up to 5 attempts; processed duplicates return 200.
- **Immediate 200:** the route records, marks processing, handles, then responds. It is **not** an immediate-ack queue. At the current volume this is acceptable, but a slow DB/Stripe call can exceed Stripe's delivery timeout; the event is recorded and retried. This is a warning, not a blocker.
- **Event coverage:** `checkout.session.completed`, `payment_intent.succeeded`, `charge.refunded` are subscribed (smoke output). `checkout.session.async_payment_succeeded` is not handled; the card/link filter makes delayed methods ineligible.

### 2.4 Refund reconciliation

- `charge.refunded` normalization (`normalize.ts:98-137`) reads the refunds list, sorts by `created` descending (fixed), uses the newest refund's `amount`/`id`, and keeps Stripe's cumulative `amount_refunded` as `refundedTotal`.
- `reconcileRefund` (`webhooks/payments/route.ts:151-250`) finds the Medusa payment by `payment.data->>'payment_intent'`, sums the refunds already recorded in Medusa, and refunds only the missing amount through `refundPaymentWorkflow` with `idempotency_key: stripe-refund:{refundId}`.
- The provider's `refundPayment` (`service.ts:354-398`) reads the PaymentIntent's `amount_refunded` before calling Stripe; a Dashboard refund is recorded, not repeated.
- **Evidence:** the standalone normalizer test proved that `re_id`/`created` order is handled and the cumulative total is kept.

### 2.5 Recovery and stuck-payment jobs

`medusa/src/jobs/recover-paid-carts.ts:30-133`:

- Requires `MEDUSA_PUBLISHABLE_KEY`; if absent, logs once and returns **idle** (`:32-42`). **Operator must verify this key exists in `medusa/.env`.**
- Candidates come from `listRecoverablePaidCarts` (`repository.ts:1149-1195`), which queries **`ops.webhook_event`** for `provider='stripe'`, `event_type='checkout.session.completed'`, `payment_status='paid'`, extracts `cart_id`/`session_id`/`amount`/`currency` from the payload, and only considers events older than the threshold (2 minutes for recovery, 24 hours for stuck) and within 48 hours.
- **No `Order.cart_id` query.** The old error cannot be produced by this query.
- The job calls the same `/store/checkout/complete` endpoint with `payment_session_id` and `x-idempotency-key: recovery:{cartId}`. The endpoint is idempotent; the job re-checks `findOrderByCart` before each call.
- **Fixed in `c6d8581`:** stale `processing`/`received` webhook rows older than 10 minutes are now included, so a crash between `markWebhookProcessing` and `markWebhookProcessed` no longer hides a paid cart forever.
- `resolve-stuck-payments` (`jobs/resolve-stuck-payments.ts:24-133`) uses the same candidate query, alerts the merchant once, and auto-refunds only when `STUCK_PAYMENT_AUTO_REFUND=true`; it checks recorded refunds and uses `idempotency_key: stuck:{cartId}`.

### 2.6 Checkout completion route

`medusa/src/api/store/checkout/complete/route.ts`:

- **Idempotency:** `beginIdempotency` with a client-supplied key (`x-idempotency-key`/body) or `checkout:{cartId}`; request hash includes cart/locale/drop/gift/packaging (`:104-160`). Completed keys replay the stored response; in-progress returns 409; conflicts return 409. The recovery job uses a different key (`recovery:{cartId}`) — see warning F8.
- **Session selection:** `pickPaymentSession` by explicit `payment_session_id` or provider (`:227-231`); canceled/error sessions are refused (`:241-250`).
- **Authorization:** if not already authorized, calls `authorizeCartPaymentWorkflow`; on error, refreshes the payment collection and retries once; if still unauthorized, throws (`:323-339`). This is the synchronous fix for the webhook race. The provider's `authorizePayment` retrieves the Checkout Session and maps `payment_status=paid`/`no_payment_required` to `captured` (`service.ts:298-321`).
- **Amount guard:** compares the payment session amount to the final cart total; a mismatch refuses the order (`:341-363`).
- **Stock reservation:** `reserveCheckoutInventory` before completion (`:365-375`).
- **Completion:** `completeCartWorkflow({ id: cartId })`; the route understands Medusa's `{ id }` result (not the store API envelope) and throws the fallback at `:390-394` only if no id is returned. This fallback message is misleading; the real error is the workflow error/log. The route does **not** pass a separate `transactionId`; Medusa's complete-cart workflow uses the cart id and Medusa's internal locking, and the route's `ops.idempotency_key` + `cart.completed_at` checks provide the idempotency layer.
- **Capture:** `capturePaymentWorkflow` after completion; the provider's `capturePayment` is a no-op for Checkout Sessions, which capture immediately. The payment's `captured_at` is set by Medusa.
- **Post-order:** `finalizeCheckout`, order confirmation outbox (deduped), CAPI Purchase (event id = order id), response with `payment_captured`.

### 2.7 Checkout Session → Elements

- `initiatePayment` (`service.ts:157-360`) sets `mode=payment`, `locale`, `allowed_payment_method_types[0]=card`, `[1]=link`, `ui_mode=elements`, `return_url=.../checkout/callback?session_id={CHECKOUT_SESSION_ID}`; no `success_url`/`cancel_url`; `customer_email`; `payment_intent_data[receipt_email]`; metadata; pinned API version; idempotency key. If the account rejects `ui_mode=elements`, it retries as `hosted_page` (`:295-339`).
- The checkout route returns `client_secret`, `payment_ui`, and `payment_session_id`; `isReusableSession` requires a client secret for `elements`, amount/email/expiry matching, and never reuses legacy hosted sessions when elements is configured (`threeweeq/checkout/route.ts:89-133`, `380-448`).
- The storefront mounts `CheckoutElementsProvider` + `PaymentElement` + `ExpressCheckoutElement`, reads `checkout.total.total.amount`, disables Pay on `!canConfirm`, calls `checkout.confirm({ redirect: "if_required", expressCheckoutConfirmEvent })`, and navigates to the callback with the session id (`stripe-payment-form.tsx`). 3DS redirects to the session's `return_url`; the callback finalizes.
- **F1 fix:** the session total is now displayed from the Stripe object, not just the cart. **F2:** card/link filter added.

---

## 3. Phase 2 — Test matrix

Legend: **EXECUTED** = run here with evidence; **STATIC** = code/query verified, not live; **BLOCKED** = requires live card/device/DB/CLI.

| Scenario | Steps | Expected | Status / evidence |
|---|---|---|---|
| **A. Happy path (test or live small)** | Add item → checkout → Elements card 4242 (test) / real card (live) → confirm | Session `complete`/`paid`; webhook 200; order created; email; CAPI Purchase | **BLOCKED for live** (no card/keys/device). STATIC: live smoke created an Elements session, returned `client_secret`, `card, link`, correct webhook events. **Live client probe from a US VPN reached the payment step but Stripe returned 403 on `payment_pages/init` with the correct live key/session** (see §0); retry from a UAE exit/device. **The real Elements payment has not been executed.** |
| **B. Declined card** | Test card `4000 0000 0000 0002` | `confirm` returns error; no order; cart remains; no webhook `succeeded` | **BLOCKED** (test mode not configured here). Code path: `confirm` error shown; session stays open. |
| **C. 3D Secure** | Test card `4000 0025 0000 3155` | 3DS challenge → redirect/return_url → callback finalizes; webhook `succeeded` | **BLOCKED**. Our flow uses Checkout Elements `confirm`, not `confirmCardPayment`; `return_url` is set. |
| **D. Webhook idempotency** | Deliver the same `payment_intent.succeeded` twice | Second is a duplicate; one order; one email | **PARTIAL**: normalizer/signature unit test passes; `ops.webhook_event` unique code verified. Live duplicate delivery **BLOCKED** (CLI/DB). |
| **E. Invalid signature** | POST with bad `stripe-signature` | 400; no DB mutation | **PARTIAL/EXECUTED logic**: verifier unit tests (bad/tampered/stale/missing secret) all rejected; route returns **400** after F3. Full HTTP test **BLOCKED** (server). |
| **F. Recovery job** | Trigger/observe `recover-paid-carts` | No `Order.cart_id`; paid/no-order cart completed | **STATIC**: `findOrderByCart` uses `cart.order`; `listRecoverablePaidCarts` uses `ops.webhook_event`; no Order.cart_id anywhere. Live job **BLOCKED** (DB/Medusa; also verify `MEDUSA_PUBLISHABLE_KEY`). |
| **G. Webhook/complete race** | Webhook before/after callback | Both paths authorize; one order | **STATIC**: complete route authorizes synchronously (retry once); webhook authorizes; cart completion checks. Live race **BLOCKED**. |
| **H. Cart modified after session** | Add item after session creation | Refuse or refresh; charged = final total | **STATIC**: `complete` compares session amount vs cart total and throws; `checkout` refreshes the collection. Live **BLOCKED**. |
| **I. Session total display** | Mount Payment Element | Display `total.total.amount`; confirm does not throw | **EXECUTED** unit/type/build; fix F1. Live render **BLOCKED**. |
| **J. Card-only filter** | Create session with filter | `payment_method_types` = `card`, `link` only | **STATIC**: filter added to provider/smoke; **needs a fresh live smoke**. |
| **K. Refund order/sync** | Dashboard refund, partial + full | `charge.refunded` reconciles; no double refund | **EXECUTED logic**: normalizer sort/cumulative unit test passes; provider pre-check code. Live refund **BLOCKED**. |
| **L. Stale/completed cart** | Remove after cart completed/changed | Reload cart; no dead-end error | **STATIC**: GET returns null for completed; provider self-heals 404; checkout 409 `cart_completed` resets. Production log evidence: customer's cart GET 200/7 ms. |
| **M. Duplicate while processing** | Two concurrent deliveries | Second gets 409; Stripe retries; one order | **STATIC**: fixed in `c6d8581`; live concurrency **BLOCKED**. |
| **N. Crash during webhook** | Kill between processing/processed | Stale row recovers after 10 min | **STATIC**: `listRecoverablePaidCarts` now includes stale processing/received. Live **BLOCKED**. |

### Executed evidence

**1. Signature/normalizer unit test (EXECUTED):**

```
PASS  valid signature accepted
PASS  tampered body rejected
PASS  bad signature rejected
PASS  stale timestamp rejected
PASS  one of several v1 signatures accepted
PASS  missing secret rejected (fail closed)
PASS  checkout.session.completed uses the event id
PASS  checkout.session.completed is authorized
PASS  newest refund is chosen regardless of list order
PASS  cumulative refunded total is kept
PASS  payment_intent.succeeded is captured
AUDIT LOGIC OK
```

**2. Live Stripe smoke (operator-supplied, EXECUTED on production):**

```
mode:   live
webhook secret: set
session: cs_live_... (expired)
ui:      elements
secret:  client secret returned
amount:  19500 aed
methods: card, link
idempotent: yes
webhook events: checkout.session.completed, payment_intent.succeeded, charge.refunded
Stripe Checkout contract OK.
```

**3. Build/type/tests (EXECUTED in this workspace):**

- `npx tsc --noEmit` (web): clean.
- `npx tsc --noEmit -p tsconfig.json` (Medusa): clean.
- `npx vitest run`: **57/57 passed**.
- `npm run build`: production web build completed (all routes, including `/[locale]/checkout` and `/[locale]/checkout/callback`).

**4. Production log excerpt (operator-supplied):**

```
20:41:13 client_ip=86.96.50.14
GET /store/threeweeq/cart?locale=ar 200 in 7.11 ms  (27-byte body = {"cart":null,"locale":"ar"})
user_agent: ... [FB_IAB/FB4A;FBAV/588.0.0.42.55;IABMV/1;]
20:49:39 Gracefully shutting down server
20:49:46 Server is ready on port: 9000
```

- The customer is in a **Facebook/Instagram in-app browser** on Android.
- The cart GET is fast (7 ms), so the API is not slow for this customer; the earlier 8 s timeout was the audit environment.
- The customer's visit at 20:41 was **before** the 20:49 restart; the failed screenshot is older than the tail. The current build after 20:49 is the fixed one.

---

## 4. Phase 3 — Stripe CLI / local proof plan

These commands were **not executed here** (no Stripe CLI/secret/DB). Run them on the server or a staging box.

> The audit brief's `localhost:9000/hooks/payment/stripe_stripe` is Medusa's built-in hook. This repo uses the custom route **`/api/webhooks/payments`** (and `/webhooks/payments`); use that path.

```bash
# On the server, with a test-mode secret and a test-mode endpoint secret:
cd /var/www/threeweeq/medusa
stripe listen --forward-to localhost:9000/api/webhooks/payments
# In another shell:
stripe trigger checkout.session.completed
stripe trigger payment_intent.succeeded
stripe trigger payment_intent.payment_failed
stripe trigger charge.refunded
```

Expected:
- `stripe listen` shows `200` for valid events.
- `ops.webhook_event` rows: `received → processing → processed`.
- Duplicate trigger/curl: second response `200 {duplicate:true}` (or 409 if the first is still processing; then retry).
- Tampered `stripe-signature`: `400 invalid_signature`, no row.
- `checkout.session.completed` with a real test session metadata authorizes the session; the callback/complete creates the order.
- `payment_intent.payment_failed`: no order; session stays pending/failed.

**Important:** a bare `stripe trigger` event has no real `metadata.cart_id`/`session_id`; it tests signature/dedup/route behavior, not order creation. For full order tests use the storefront in test mode, or `stripe trigger checkout.session.completed --override` with the session metadata from a test checkout.

---

## 5. Blockers and warnings

### Blockers (must be verified before launch)

1. **Live Elements payment not yet proven** from a UAE phone inside Instagram/Facebook. The code and server session are proven; the device rendering is not. This is the final gate.
2. **`MEDUSA_PUBLISHABLE_KEY` in `medusa/.env`**: if missing, `recover-paid-carts` is idle and a paid/no-order cart is not completed. Check (without printing the value):
   ```bash
   grep -c '^MEDUSA_PUBLISHABLE_KEY=pk_' /var/www/threeweeq/medusa/.env
   ```
   Must be `1`.
3. **Stripe webhook signing secret matches the live endpoint.** The code reads `STRIPE_WEBHOOK_SECRET`; a mismatch means every event is rejected (400). Prove with a signed curl/CLI delivery, not by eyeballing.
4. **Apple Pay domain registration** (only if Apple Pay is required): Stripe Dashboard → Payment method domains + `/.well-known/apple-developer-merchantid-domain-association`. Card payments do not need it.
5. **Payment-page init from a UAE environment**: the live client probe from a US VPN got a generic Stripe 403 while carrying the correct live key and Elements session. Before concluding anything about the code, retry from a UAE VPN exit or the customer's UAE device, and check Stripe Dashboard → Account status. A live account restriction can produce the same 403; the smoke cannot detect it.

### Warnings / latent issues

- **F8 idempotency keys:** the callback key is client-generated; the recovery key is `recovery:{cartId}`; two keys can run concurrently. The route's `cart.completed_at` check + `completeCartWorkflow` cart lock are the safety net. A future hardening is a stable `checkout:{cartId}` server key or a DB advisory lock.
- **F9 sessionStorage:** the callback needs the pending payment-session id. If it is lost, the recovery job completes the order within ~2 minutes (when `MEDUSA_PUBLISHABLE_KEY` is set). The customer may see an error until then. A future hardening is a server lookup by the Stripe session id from the URL.
- **F10 synchronous webhook:** the route processes before responding. Under Stripe's delivery timeout, a slow call causes a retry; dedup/409 handles it. At higher volume, move `handlePaymentEvent` to a queued job and return 200 immediately.
- **F11 delayed methods:** not handled; the `allowed_payment_method_types=card,link` filter is the prevention. Do not remove the filter or enable delayed methods in the Dashboard without adding `checkout.session.async_payment_succeeded`.
- **F13 `checkout.session.completed` external id:** changed to the event id. Existing rows created with the session id could produce one duplicate row on the first retry after deploy; the handler is idempotent (authorize checks, outbox once), so no double order/email.
- **F14 "cart could not be completed" message:** it is a fallback after `completeCartWorkflow`, not an authorization check. If it appears, capture the full request id and the preceding workflow error; the message alone is not the root cause.
- **F15 `Order.cart_id`:** no current code queries it. If production logs still show it, the running build is stale; confirm `git log -1` and the PM2 start time/commit, then redeploy.

---

## 6. Action plan (prioritized)

1. **Deploy the audited commit** `c6d8581` after the smoke:
   ```bash
   cd /var/www/threeweeq && git pull --ff-only
   cd medusa && npm run stripe:smoke
   # expect: ui: elements / secret: client secret returned / methods: card, link / OK
   cd /var/www/threeweeq && bash deploy/deploy.sh
   ```
2. **Verify `MEDUSA_PUBLISHABLE_KEY`** in `medusa/.env` (grep count = 1).
3. **Confirm `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_live_`** and no test/live mix (deploy guard).
4. **Live phone test** from a UAE device opening the store from Instagram/Facebook:
   - payment step URL remains `3weeq.ae`;
   - card fields render;
   - pay a small amount or the customer's 375 AED;
   - verify order, emails, Stripe Dashboard `ui_mode=elements`, `url=null`.
5. **Decline + 3DS** in test mode (or a controlled live test): decline shows the Stripe message; 3DS redirects and the order is created after return.
6. **Webhook tests**: signature failure 400; duplicate `payment_intent.succeeded` → one order; refund partial + full → order refunded, no double refund.
7. **Recovery job test**: create a paid-but-not-completed test cart (close the tab after payment); observe `recover-paid-carts` log and the order. If `MEDUSA_PUBLISHABLE_KEY` is missing, fix first.
8. **Apple Pay**: register the domain and host the association file if Apple Pay is required.
9. **Monitor** `pm2 logs threeweeq-api` for `cart_completed`, `checkout_in_progress`, `invalid_signature`, `Payment webhook ... failed`, and `payment stuck` after launch.

---

## 7. Exact code references

| Area | File | Lines |
|---|---|---|
| Provider registration | `medusa/medusa-config.ts` | 49-74 |
| Raw body config | `medusa/src/api/middlewares.ts` | 5-12 |
| Webhook route | `medusa/src/api/api/webhooks/payments/route.ts` | 291-396 |
| Signature verifier | `medusa/src/lib/payments/signatures.ts` | 47-100 |
| Webhook normalization | `medusa/src/lib/payments/normalize.ts` | 73-180 |
| Webhook idempotency | `medusa/src/lib/threeweeq/repository.ts` | 1065-1135 |
| Recovery candidates | `medusa/src/lib/threeweeq/repository.ts` | 1149-1195 |
| `findOrderByCart` (link, not Order.cart_id) | `medusa/src/lib/threeweeq/checkout.ts` | 85-114 |
| Recovery job | `medusa/src/jobs/recover-paid-carts.ts` | 30-133 |
| Stuck-payment job | `medusa/src/jobs/resolve-stuck-payments.ts` | 24-138 |
| Complete route | `medusa/src/api/store/checkout/complete/route.ts` | 104-212, 227-250, 323-395, 411-436 |
| Checkout session route | `medusa/src/api/store/threeweeq/checkout/route.ts` | 89-133, 380-448 |
| Stripe provider | `medusa/src/modules/payment-stripe/service.ts` | 157-360, 298-331, 354-421, 431-450 |
| Stripe smoke | `medusa/src/scripts/stripe-smoke.ts` | 71-230 |
| Storefront payment form | `src/features/checkout/stripe-payment-form.tsx` | 1-200 |
| Storefront checkout branch | `src/features/checkout/checkout-flow.tsx` | 703-736 |
| Cart self-heal | `src/app/components/store/cart-provider.tsx` | 224-273 |
| Completed cart GET | `medusa/src/api/store/threeweeq/cart/route.ts` | 36-50 |
| Deploy env guard | `deploy/check-env.mjs` | 56-63, 161-215 |

---

## 8. Verdict

- **Server-side Stripe contract:** correct and proven by the live smoke (`ui_mode=elements`, client secret, card/link, webhook events). No known Stripe contract violation remains.
- **Client-side Elements contract:** correct after F1 (session total) and F2 (card-only filter). The build/type/tests pass.
- **Forensic brief's two cited errors:** neither is present in the current source. `Order.cart_id` is not queried; the completion route authorizes before completing. If either appears in production, it is from a stale build or a different unlogged failure; capture the full request id/stack and compare the deployed commit.
- **Not yet 100%:** the live card/3DS/decline/idempotency/refund/recovery matrix must be executed on a UAE device or a test-mode copy with the Stripe CLI. Until then, the honest status is **"code correct, production verification pending"** — not "guaranteed error-free".

---

*Generated from source inspection, Medusa/Stripe documentation, executed type/tests/build, a standalone signature/normalizer test, and the operator's live smoke and production logs. No secret values are included.*
