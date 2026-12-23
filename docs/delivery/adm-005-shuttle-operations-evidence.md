# ADM-005 — Shuttle Operations Foundation Verification Evidence

Branch: `feature/adm-005-shuttle-operations`  
Date: 2026-12-23

## Scope Summary

Upgraded the three read-only shuttle operations staff routes in `@airport/admin`:

- `/app/staff/shuttle/routes` (`ShuttleRoutesPageComponent`)
- `/app/staff/shuttle/schedules` (`ShuttleSchedulesPageComponent`)
- `/app/staff/shuttle/vehicles` (`ShuttleVehiclesPageComponent`)

Key implementation components:

- Typed read-only adapter interfaces, synthetic operational datasets, view-state resolver, and fail-closed `PendingBackendShuttleAdapter` in `apps/admin/src/app/core/shuttle-operations.adapter.ts`.
- Read-only Angular facade in `apps/admin/src/app/core/staff-shuttle-operations.service.ts`.
- Shared accessible modal detail drawer (`ShuttleDetailDrawerComponent`) in `apps/admin/src/app/features/shuttle/shuttle-detail-drawer.component.ts` with `ModalStateService` `inert` background coordination, Tab focus trapping, Escape dismissal, and focus restoration.
- Required booking and operations backend contracts documented in `docs/contracts/shuttle-operations-contract-plan.md`.

## Constraint & Boundary Verification

- **No live booking or capacity claims:** Schedules report static `nominalSeatCapacity` with `bookingCapacityState: 'contract-pending'` and explicit UI notices that live seat reservations and holds require an approved booking engine contract.
- **Read-only boundary:** Zero schedule edits, vehicle assignments, cancellations, or operational mutations.
- **No invented endpoints:** Zero WordPress REST or GraphQL URLs invented; `PendingBackendShuttleAdapter` fails closed with `SHUTTLE_CONTRACT_PENDING`.
- **Shared component & token reuse:** Uses existing `PageHeaderComponent`, `SearchFilterBarComponent`, `DataTableComponent`, `StatusBadgeComponent`, `PaginationComponent`, `StatePanelComponent`, `IconComponent`, and Zayed V2 CSS variables without modifying shared design tokens.
- **Isolation:** No changes to `apps/storefront/`, `plugins/`, or `apps/admin/src/app/features/staff-users/`.

## Automated Verification Results

| Check | Command | Result |
| --- | --- | --- |
| Admin TypeScript & template check | `npm run typecheck -w @airport/admin` | Pass — 0 errors (`ngc -p tsconfig.app.json --noEmit`) |
| Admin production build | `npm run build:admin` | Pass — `466.61 kB` raw / `101.36 kB` estimated transfer |
| Unit & contract tests | `npm test` | Pass — 28/28 tests (`scripts/adm-005-shuttle.test.mjs` + existing suites) |
| Shared admin browser regression | `npm run test:admin:browser` | Pass — 3/3 headless Chrome E2E tests |
| ADM-005 shuttle browser E2E | `node --test scripts/adm-005-shuttle-browser.e2e.mjs` | Pass — verified `/app/staff/shuttle/routes`, `/app/staff/shuttle/schedules`, and `/app/staff/shuttle/vehicles` pagination, accessible drawers (`role="dialog"`, `inert` background landmarks, Tab trap, Escape focus restoration), loading/empty/error/permission-denied states, and RTL Preview drawer geometry |
| GitHub Actions CI wiring | `.github/workflows/ci.yml` | Runs `node --test scripts/adm-005-shuttle-browser.e2e.mjs` after `npm run build` and `npm run test:admin:browser`, reusing the configured Chromium `CHROME_PATH` and failing explicitly if build output or browser binary is missing |

## Open Blockers / Dependencies

- Live shuttle operations read endpoints (WordPress child-site scoped, capability-protected) require backend contract approval (`docs/contracts/shuttle-operations-contract-plan.md`).
- Authoritative seat availability, reservation holds, and booking counts require an approved booking engine contract.
- Future operational mutations (dispatch, reassignment, cancellation) require staff role matrix (`P1-04`) and audit logging approval.
