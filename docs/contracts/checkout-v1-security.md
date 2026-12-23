# Checkout v1 security and payment boundaries

Status: draft only. No route, order mutation, payment integration, callback or reconciliation job is enabled.

- Resolve exactly one airport from trusted host/site and server-managed cart session context. Reject a cart or booking hold scoped to another airport. Do not accept airport IDs, prices, currency, totals, stock, availability or payment status from the browser.
- Reject checkout attempts when the authoritative server cart is empty.
- Before an attempt, re-read authoritative product prices and availability, validate every service hold against the provider expiry using one request clock, and reject changed/expired holds. Compute all line totals, taxes, fees and final total server-side only after their rules are approved. This draft does not choose tax, fee, discount or rounding policy.
- Require an idempotency key scoped to authenticated customer/session, airport and operation. A same-key/same-request retry replays the prior outcome; same-key/different-request conflicts. Storage, retention, concurrency locking and response replay lifetime need platform approval.
- Customer identity and authorization must be approved before enabling checkout. Bind attempts and orders to the server-authenticated principal, protect mutations against CSRF, rate-limit attempts and use `private, no-store` for all cart/checkout responses.
- Never collect or store card numbers, security codes or payment credentials in WordPress, browser storage, logs or this API. Use an approved hosted/tokenized payment provider after its contract is reviewed.
- A browser return/redirect is not payment evidence. Only a provider-authenticated server-to-server event or an independently verified provider status may change payment state. Verify signature and event age, merchant/account, order, amount and currency; process each provider event idempotently. Provider authentication and callback shape are unresolved.
- Reconciliation compares provider transactions with internal order/payment records, detects missing, duplicate, reversed and amount-mismatched events, and sends exceptions to an authorized operational process. Schedule, source of truth, permissions, audit fields, retention and dispute workflow remain unresolved.
- Return stable safe error codes without provider bodies, secrets, payment tokens, passenger data or implementation details. Log only opaque correlation and idempotency references with restricted access and approved retention.

## Decisions required before live checkout

Identity/session owner and customer authorization; payment provider and hosted flow; tax/fee/discount and currency rules; order/payment state machine; signature verification and replay window; idempotency persistence/retention; reconciliation owner and escalation; privacy retention; rate limits and monitoring; approved endpoint origin and CSRF strategy.
