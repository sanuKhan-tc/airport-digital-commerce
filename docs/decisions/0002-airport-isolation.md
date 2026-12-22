# ADR 0002 — Airport isolation

Status: Accepted for starter

Use one WordPress Multisite child site per airport. Resolve the active airport through trusted domain configuration. Scope cart sessions, content, inventory, pricing, orders and bookings to that site. Switching airports starts a new session.

The included pure resolver accepts an explicit allowlist and rejects unknown or duplicate hosts. Production ingress validation and configuration remain to be implemented. Never trust arbitrary forwarded headers.
