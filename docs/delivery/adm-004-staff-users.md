# ADM-004 — Staff Users Management Foundation

## Scope & Implementation
- **Branch:** `feature/adm-004-staff-users`
- **Route:** `/app/staff/management/user` and deep-linked read-only detail `/app/staff/management/user/:id` (`staffUsersRouteMatcher` in `apps/admin/src/app/app.routes.ts`)
- **UI & Accessibility:**
  - Upgraded `StaffUsersPageComponent` with live WordPress session banner (`/wp-json/airport-commerce/v1/staff/me`), 4-tile summary strip, searchable + department/status-filterable + sortable + paginated table, and Zayed V2 styling with RTL layout preview support.
  - Added read-only `StaffUserDetailDrawerComponent` (`role="dialog"`, `aria-modal="true"`, logical `inset-inline-end`, Tab/Shift+Tab focus trap, Escape dismissal, `ModalStateService` background `inert`, and `afterNextRender()` focus restoration).
  - Supports **loading**, **empty**, **error**, **not-found**, and **permission-denied / fail-closed** states.

## Security & Fail-Closed Policy
- The staff role matrix and staff-user REST API remain **unapproved** (`P1-04 Staff role matrix: Pending`).
- `resolveStaffUsersBoundary()` enforces **fail-closed** behavior inside any WordPress-hosted session (`data-session-url` or `data-rest-nonce` present): if an approved `data-staff-users-url` attribute is not injected by the backend, the UI displays a permission/unavailable state and renders **zero** mock rows.
- Clearly labeled synthetic mock records (`MOCK_STAFF_DIRECTORY`) are served **only** in local preview outside WordPress.
- No role changes, user creation, deletion, password resets, impersonation, or browser storage (`localStorage`/`sessionStorage`) are implemented.

## Required Future Backend Contract (Pending Approval)
Before enabling live staff directory reads in WordPress, Operations, Security, and Codex must approve and implement a versioned read-only contract (proposed `staff-users-v1.yaml`):

| Aspect | Requirement |
| --- | --- |
| **Shell injection** | WordPress plugin injects `data-staff-users-url` on `<airport-admin>` only after the contract and role matrix are approved. |
| **Endpoints** | `GET /wp-json/airport-commerce/v1/staff/users?page=&per_page=&search=&status=&department=` and `GET /wp-json/airport-commerce/v1/staff/users/{user_id}` |
| **Authentication & CSRF** | WordPress cookie authentication + `X-WP-Nonce` (`credentials: 'same-origin'`), response header `Cache-Control: private, no-store`. |
| **Authorization** | Server-enforced multisite child-site scoping + approved staff directory read capability from the signed-off role matrix (401/403 on unauthorized access; 404 for cross-site or missing IDs). |
| **Response schema (`StaffUserPage`)** | `{ items: StaffUserRecord[], page: number, perPage: number, total: number, totalPages: number }` |
| **Response schema (`StaffUserRecord`)** | Required: `{ id: number, staffCode: string, displayName: string, department: string, roleLabel: string, status: string }`. Optional: `airportSiteId?: number \| null`, `lastActiveAt?: string \| null`. |
| **Explicit exclusions** | Never return emails, phone numbers, password hashes, session tokens, arbitrary user meta, or capability mutation actions in Phase 1 read endpoints. |

## Verification Evidence

| Check | Result |
| --- | --- |
| `npm run typecheck -w @airport/admin` (Node 26.5.0) | Pass — `ngc -p tsconfig.app.json --noEmit` |
| `npm test` (including `scripts/admin-staff-users.test.mjs`) | Pass — validates fail-closed boundary resolution, schema parsing, optional fields, filtering/pagination, zero PII, and zero browser storage |
| `npm run build:admin` (Node 26.5.0) | Pass — Angular production build + `prepare-admin.mjs` |
| `npm run test:admin:browser` | Pass — existing shared admin E2E suite unaffected |
| `node --test scripts/admin-staff-users.e2e.mjs` | Pass — headless Chrome E2E verifying RTL deep-link detail drawer (`/app/staff/management/user/401`), inert background landmarks, Tab focus trap, Escape focus restoration, loading/empty/error/forbidden states, and fail-closed WordPress session behavior (0 mock rows); wired in `.github/workflows/ci.yml` after `npm run build` using `CHROME_PATH` |
