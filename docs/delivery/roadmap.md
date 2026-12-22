# Delivery roadmap

Dates and effort depend on approved contracts, design access and team capacity. Each phase ends with a reviewed PR and recorded evidence.

| Phase | Scope | Exit criteria | Dependency | Lead |
| --- | --- | --- | --- | --- |
| 0 | Repository, architecture, shells, CI | Local checks and build pass; gaps recorded | None | Codex |
| 1 | Discovery and contracts | Figma access, brand tokens, role matrix, domain and API decisions approved | Client and platform owners | Human + Codex |
| 2 | Storefront and staff foundations | Faust templates, schema generation, RTL, staff shell and authorization verified on staging | Phase 1, WordPress staging | Gemini + Codex |
| 3 | Catalog and operations | Product browse, search, detail and staff catalog/order read slices pass acceptance | Catalog schema and role matrix | Gemini + Codex |
| 4 | Services and cart | Lounge and Shuttle availability, reservations and isolated mixed cart pass integration tests | Booking and cart contracts | Gemini + Codex |
| 5 | Checkout and accounts | Verified payment, idempotency, customer account and order history pass staging tests | Identity and payment contracts | Gemini + Codex |
| 6 | Operational completion | Staff management, transactions, promotions and fulfillment meet approved workflows | Operations sign-off | Gemini + Codex |
| 7 | Release | Security, accessibility, performance, recovery and UAT sign-off | Previous phases | Human + Codex |

## Work breakdown

### Phase 1

- P1-01 Obtain Zayed design access and approved brand assets. Owner Human.
- P1-02 Confirm airport host mapping, multisite provisioning and environment domains. Owner Codex.
- P1-03 Approve identity, privacy retention, payment and booking contracts. Owner Human + Codex.
- P1-04 Define staff roles, capabilities, metric definitions and status transitions. Owner Operations + Codex.

### Phase 2

- P2-01 Generate actual Faust possible types and register verified CMS templates. Owner Gemini.
- P2-02 Build bilingual design primitives and responsive navigation. Owner Gemini.
- P2-03 Verify staff mount, nonce, permissions and rewrite behavior on staging. Owner Codex.
- P2-04 Implement Angular dashboard shell and typed API adapter against approved contracts. Owner Gemini.

### Phase 3

- P3-01 Deliver catalog list, filtering, pagination and product detail. Owner Gemini.
- P3-02 Implement schema-backed product adapters and inventory boundary. Owner Codex.
- P3-03 Deliver staff order and catalog read views with server authorization. Owner Gemini + Codex.

### Phase 4

- P4-01 Implement booking availability, capacity holds and expiry. Owner Codex.
- P4-02 Deliver Lounge and Shuttle selection flows. Owner Gemini.
- P4-03 Implement cart session rotation, airport isolation and mixed-line validation. Owner Codex.
- P4-04 Deliver cart UI and recovery states. Owner Gemini.

### Phase 5

- P5-01 Implement server checkout, payment verification and reconciliation. Owner Codex.
- P5-02 Deliver checkout, confirmation and account screens. Owner Gemini.
- P5-03 Verify duplicate submissions, failed payment and expired holds. Owner Human + Codex.

### Phase 6

- P6-01 Deliver staff users, role controls and category-based fulfillment. Owner Gemini + Codex.
- P6-02 Deliver transactions, coupons and reporting against approved definitions. Owner Gemini + Codex.
- P6-03 Verify audit trails and least privilege. Owner Codex.

### Phase 7

- P7-01 Run bilingual accessibility and end-to-end acceptance suites. Owner Human + Codex.
- P7-02 Verify backups, rollback, monitoring and load budgets on staging. Owner Codex.
- P7-03 Obtain release approval and deploy through the approved pipeline. Owner Human.

## Slice acceptance

Each task records its contract, design reference, tests, security impact, review and evidence. Changes to a shared contract require consumer review. Split oversized tasks into separately reviewable slices.
