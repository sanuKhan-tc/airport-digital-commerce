# Quality and review plan

## Test layers

| Layer | Coverage |
| --- | --- |
| Unit | Airport resolution, money mapping, locale direction, policy and time helpers |
| Component | Navigation, product cards, selectors, forms, empty and error states |
| Contract | Real staging GraphQL schema, token rotation, reservation and payment adapters |
| Integration | WordPress capabilities, nonce expiry, route mounting and site isolation |
| End to end | Product, Lounge, Shuttle and mixed checkout in English and Arabic |
| Resilience | Expired slots, failed payments, duplicate callbacks and upstream timeout |
| Accessibility | Keyboard, focus, contrast, screen reader and zoom |
| Performance | Public page rendering, cache isolation and peak load |

## Review checklist

1. Confirm scope and acceptance criteria against the project bible.
2. Review source and generated contract changes with Codex and a human reviewer.
3. Check authorization, data isolation, privacy and error handling.
4. Run applicable tests and builds. Record commands and evidence.
5. Review design screenshots against approved Figma frames.
6. Record rollback impact and deployment dependencies.

## Release gates

Require passing CI, staging smoke tests, approved security and accessibility findings, operational readiness and human release approval. Keep PRs small enough to review independently. Track exceptions with an owner and expiry.
