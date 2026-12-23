# Checkout integration readiness v1

Status: domain and port definitions only. No route, checkout persistence, order mutation, provider call, payment callback or reconciliation job is enabled.

## Cart-to-checkout transition

`CheckoutTransition::prepare` accepts an existing server cart, trusted active airport ID, server-resolved current price snapshots, idempotency key and one request clock. It rejects airport mismatch, empty cart, expired holds, a changed amount, a changed currency, a missing/extra price snapshot or an invalid key. It returns the existing typed `CheckoutAttempt`; it does not calculate tax, fees, discounts, rounding, totals or stock reservations. Service price revalidation must use an approved booking provider adapter before live checkout is enabled.

The cart fingerprint is a SHA-256 digest of ordered server cart scope, line type/reference/quantity, price amount/currency, and hold reference/expiry. It intentionally excludes the quote timestamp so a fresh quote with the same amount and currency does not turn a retry into a different request. It contains no customer data or credentials and lets the idempotency store detect changed submissions without persisting raw cart values as its comparison key.

## Idempotency storage port

`CheckoutIdempotencyStore` defines atomic `claim`, `complete` and safe `release` operations. Claims are scoped by airport, a server-derived opaque session/principal reference, operation and idempotency key. A matching in-progress request returns `in_progress`; a completed matching request returns `replay` with the stored safe outcome reference; a key reused with a different fingerprint returns `conflict`. Store implementations must make claim atomic across workers. Release is permitted only when the caller knows no external side effect occurred.

No production store is implemented. Platform approval is still needed for persistence (site-local database versus shared store), key and outcome retention, cleanup, transaction/locking behavior, crash recovery after an external side effect, session/principal scope and rate limits. Never store payment credentials, authentication tokens or raw passenger/customer data with an idempotency record.

## Reconciliation port

`PaymentReconciliationPort` accepts only a normalized `VerifiedPaymentObservation` after an approved adapter independently authenticates and verifies provider evidence. The port records an observation; it does not trust browser redirects or directly mark an order paid. Provider identity, signature scheme, event freshness, transaction identifiers, source of truth, order matching, reversal/refund semantics, duplicate-event retention, discrepancy states and operational resolution remain unapproved. No provider contract is inferred here.

## Verification boundary

Deterministic synthetic domain tests cover a valid transition, expired holds, changed amount, currency mismatch, airport mismatch, and same-key replay/in-progress/conflict behavior through an in-memory test double of the storage interface. OPS-001 reports authenticated WooCommerce checks and payment/provider integration as **NOT VERIFIED**; these tests are not live WordPress, provider, persistence, concurrency or reconciliation evidence.
