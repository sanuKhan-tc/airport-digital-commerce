# Shuttle Operations & Booking Contract Plan (ADM-005)

## Purpose

ADM-005 establishes the read-only Angular staff operations foundation for:

- `/app/staff/shuttle/routes`
- `/app/staff/shuttle/schedules`
- `/app/staff/shuttle/vehicles`

Until backend shuttle operations and booking engine contracts are formally approved and implemented by Codex / backend owners, ADM-005 operates strictly against `SyntheticShuttleOperationsAdapter` with clearly labeled synthetic datasets and a fail-closed `PendingBackendShuttleAdapter` boundary. No backend REST or GraphQL endpoints were invented.

## Required Contracts Before Live Integration

### 1. Shuttle Operations Read Contract (WordPress / Integration Boundary)

| Surface | Required Contract Scope | Security & Isolation Requirements |
| --- | --- | --- |
| Routes collection & detail | Paginated corridor list and single-route detail (`routeCode`, `routeName`, `corridorType`, `originTerminal`, `originBay`, `destinationHub`, `intermediateStops`, `estimatedDurationMinutes`, `distanceKm`, `serviceWindow`, `headwayMinutes`, `accessibilityNotes`, `status`) | Active WordPress child-site scoping (`_airport_site_id`); `manage_airport_staff` plus an approved shuttle-operations read capability; `Cache-Control: private, no-store`; same-origin cookie + `X-WP-Nonce` |
| Schedules collection & detail | Paginated departure list and single-schedule detail (`scheduleId`, `routeCode`, `departureTimeLocal`, `arrivalTimeEstimateLocal`, `timezoneLabel`, `terminalBay`, `plannedVehicleRef`, `plannedVehicleClass`, `nominalSeatCapacity`, `serviceDayType`, `status`, `operationalNotes`) | Airport local time authority (`Asia/Dubai` or child-site configured IANA timezone); opaque cursor or exact-total pagination contract aligned with authorization volume; no passenger manifest PII in list responses |
| Vehicles collection & detail | Paginated fleet inventory and single-vehicle detail (`fleetId`, `registrationCode`, `vehicleClass`, `propulsion`, `nominalSeatCapacity`, `wheelchairBays`, `luggageCapacityUnits`, `stagingZone`, `lastInspectionDate`, `nextInspectionDue`, `status`, `maintenanceNotes`) | Exclude driver personal data (names, phones, license numbers); read-only inspection metadata; private non-cacheable responses |

### 2. Booking Engine & Authoritative Capacity Contract

ADM-005 intentionally makes **no live booking or seat capacity claims**. Before displaying reserved seat counts, remaining seats, or passenger counts on `/app/staff/shuttle/schedules`, an approved booking engine contract must define:

1. **Authoritative Capacity Snapshot:** Real-time total capacity, active holds, confirmed seats, and remaining bookable seats per departure slot, stamped with a server timestamp and correlation ID.
2. **Reservation Hold & Expiry Lifecycle:** Hold TTL, expiry release rules, overbooking prevention, and reconciliation with WooCommerce order completion/cancellation.
3. **Flight & Policy Validation:** Airport-local-time cutoff windows, flight-number validation rules (if required), and backend-authoritative cancellation/refund eligibility.
4. **Failure Semantics:** Fail-closed behavior when the booking engine is unreachable or returns stale capacity snapshots.

### 3. Future Operational Mutation & Dispatch Contracts (Out of Scope for ADM-005)

Schedule edits, vehicle assignments, dispatch status transitions, bay reassignments, and trip cancellations are strictly excluded from ADM-005. Future write phases require:

- Role matrix approval (`P1-04`) separating read-only viewers from shuttle dispatchers and fleet managers.
- Idempotent server-side mutation endpoints with object-level capability checks and CSRF/nonce verification.
- Mandatory structured audit logging through the site-local `wp_airport_commerce_audit` table (actor ID, child-site ID, event key, object type, object ID — no personal data payloads).
- Explicit conflict handling when a schedule edit or vehicle swap affects confirmed passenger reservations.
