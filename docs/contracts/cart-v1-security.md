# Cart v1 session and security design

Status: draft, no endpoint or persistence enabled.

- Resolve airport only from trusted request host/site context. Never accept a browser `airportSiteId` as authority. A request reaching another child site gets a new cart scope; switching airport rotates the session and discards access to the prior site's cart.
- Persist only an opaque, high-entropy server-side session handle in a Secure, HttpOnly, SameSite cookie. Rotate the handle at authentication/privilege changes and airport changes. Cookie domain/path, lifetime, idle/absolute expiry, and session store remain deployment decisions.
- Require CSRF protection for mutations (WordPress REST nonce or approved anti-CSRF token plus same-origin checks). CORS must not make cookies available to untrusted origins. GET responses are `private, no-store`.
- Store product/service references, quantities, and provider/Commerce server price snapshots. Re-read product price/availability and validate service hold expiry at mutation and before future checkout. Ignore browser prices, currency, totals, site IDs, and status.
- Cart lines must match the cart child site and currency. Quantity must be a positive integer. Service lines require a valid, unexpired provider hold once booking integration is approved. Failure is closed with safe codes and no provider payloads.
- Idempotency for future mutating cart operations must be scoped to session + airport + operation; key replay must return the prior outcome and mismatched payload reuse must conflict. Retention and store are pending platform approval.
- No payment, checkout, reservation creation, or provider calls are part of WP-005.
