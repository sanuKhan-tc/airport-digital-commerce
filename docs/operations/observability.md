# Operations and incident readiness

## Signals

Track public request latency and errors, GraphQL and integration latency, cart validation failures, booking conflicts, payment reconciliation failures and staff authorization errors. Separate metrics by environment and airport using nonpersonal identifiers.

Use correlation IDs across the storefront, WordPress and integration layer. Avoid logging tokens, passport details, full payment data or raw customer payloads.

## Alerts

Agree thresholds and on-call ownership during Phase 1. Prioritize failed payment reconciliation, sustained checkout failure, capacity inconsistency and suspected unauthorized access.

## Incident response

1. Identify the affected airport, environment and time window.
2. Preserve sanitized evidence and notify the assigned incident owner.
3. Disable affected transactional entry points if safe processing cannot be guaranteed.
4. Reconcile orders, payments and reservations using approved operational tools.
5. Restore service after verification and record corrective actions.

The client must provide escalation contacts and recovery objectives before launch.
