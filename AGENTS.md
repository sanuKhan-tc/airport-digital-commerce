# Development instructions

Read docs/PROJECT_BIBLE.md, docs/architecture/overview.md, docs/delivery/progress.md and the relevant app instructions before changing code. Accepted decisions live in docs/decisions. Report conflicts with the project bible before changing a boundary.

## Ownership

- Storefront implementation belongs to Gemini through Antigravity.
- Angular admin implementation belongs to Gemini.
- WordPress plugins, backend contracts and infrastructure implementation belong to Codex.
- Humans and Codex review changes across all surfaces. Review includes security and integration checks.
- Ownership describes the delivery workflow. Coordinate cross-surface changes through a reviewed contract.

## Working rules

- Work one approved phase and vertical slice at a time. Update progress and record evidence.
- Keep WordPress core, secrets, customer data and generated build output out of Git.
- Preserve Pages Router and Apollo Client 3 for Faust. Verify installed schemas before adding GraphQL operations.
- Keep airport data, sessions, caches and carts scoped to the child site.
- Keep protected operations server-side. Enforce capabilities and ownership on every backend action.
- Never store passport, payment or authentication secrets in browser storage or logs.
- Use backend-authoritative prices, availability, policy and payment status.
- Add tests for changed behavior. Run npm run check and npm run build when applicable.
- Update an ADR when an architectural decision changes. Record assumptions and blockers.
- Do not mark a feature complete until its acceptance evidence is linked.
- Require human approval for production deployments, migrations and destructive actions.
