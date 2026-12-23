# Booking v1 draft semantics and open decisions

Status: proposed, not approved. The OpenAPI file is a contract discussion artifact only; this repository registers no booking routes.

## Proposed semantics

- **Availability:** read-only provider snapshot for a service reference, requested time and party size. It creates no reservation and does not guarantee capacity. The provider is authoritative; stale/unavailable results fail closed.
- **Capacity:** expressed as provider-defined units. Shuttle seats and lounge guests are not assumed to share a unit or eligibility model. Snapshot fields and consistency guarantees need provider/Operations approval.
- **Hold:** a server-side atomic revalidation and temporary capacity claim, bound to one airport child site, service reference, time, party size and authoritative price snapshot. The client cannot select site, price or currency.
- **Expiry:** provider returns an absolute expiry timestamp; expired holds release capacity and cannot be revived. Hold duration, clock tolerance and cleanup SLA remain undecided.
- **Cancellation:** only an unexpired hold may be requested for cancellation; repeated cancellation is idempotent and produces the same terminal outcome. Whether cancellation is allowed after downstream order linkage is unresolved; no refund/payment operation is implied.
- **Idempotency:** hold creation and cancellation require an opaque key. A repeated key with the same operation and payload replays the prior result; key reuse with a different payload conflicts. Retention duration, storage and provider support are unresolved.
- **Errors:** map errors to safe stable codes; never return provider payloads, credentials, passenger data or internal traces. Responses are private and no-store.
- **Isolation:** derive airport from trusted WordPress child-site context and scope lookup, hold, cancellation and idempotency records to that site. A reference from another child site resolves as not found.

## Decisions and owners

| Open decision | Owner | Needed before |
| --- | --- | --- |
| Booking provider, API transport and source of truth | Platform owner + Codex | Any live adapter or route |
| Shuttle capacity unit, passenger classes, schedule/timezone and cutoff policy | Operations + provider | Shuttle availability display/hold |
| Lounge party limits, eligibility, hours and capacity unit | Operations + Legal + provider | Lounge availability display/hold |
| Hold TTL, expiry sweep, overbooking guarantees and concurrency semantics | Operations + provider | Any hold implementation |
| Cancellation eligibility after order linkage and reconciliation owner | Operations + Commerce | Cancellation implementation |
| Fare components, taxes, currency authority and quote validity | Pricing owner + Finance + provider | Price display/hold acceptance |
| Idempotency key retention, replay rules and cross-provider behavior | Platform owner + provider | Mutation implementation |
| Sensitive traveler/flight inputs, retention and access policy | Legal + Operations | Passenger data collection |

Parallel ownership: FE-006 owns shuttle-selection files, FE-007 owns lounge-selection files and ADM-006 owns fulfillment routes/navigation. Codex owns this backend contract. Consumers should review the draft contract; merge overlapping progress/verification edits only after rebasing on master. CI changes must be coordinated rather than independently replacing shared workflow configuration.
