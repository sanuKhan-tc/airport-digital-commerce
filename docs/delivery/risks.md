# Risk register

| Risk | Impact | Mitigation | Owner | Status |
| --- | --- | --- | --- | --- |
| Storefront Figma access unavailable | Branding cannot be verified | Grant file access and approve tokens | Design owner | Open |
| Unknown WooGraphQL schema | Invalid operations | Generate against staging and add contract tests | Codex | Open |
| Payment provider contract missing | Checkout blocked | Approve signed callbacks and reconciliation | Client + Codex | Open |
| Booking capacity race | Overbooking | Require atomic holds and expiry tests | Codex | Open |
| Staff roles undefined | Excess access | Approve capability matrix | Operations | Open |
| WP Engine topology unverified | Routing or build failure | Test child-site and Node deployment on staging | Platform owner | Open |
| Traveler privacy requirements unknown | Sensitive data exposure | Approve minimization and retention before collection | Client | Open |

| Faust CLI dependency advisories | Build environment exposure | Track upstream fixes and review full audit before release | Codex | Open |
