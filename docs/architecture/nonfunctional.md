# Nonfunctional requirements

The following are proposed targets for stakeholder approval. Measure them on staging using representative data before committing to service levels.

| Area | Proposed acceptance | Verification |
| --- | --- | --- |
| Availability | Define monthly SLO and maintenance window | Platform and operations review |
| Performance | Target good Core Web Vitals at the 75th percentile | Real-user monitoring and synthetic tests |
| Accessibility | WCAG 2.2 AA target for customer and staff journeys | Automated checks plus keyboard and screen-reader review |
| Localization | English and Arabic, correct direction and airport time zone | Bilingual review and RTL screenshots |
| Security | Least privilege, protected sessions and verified callbacks | Threat review, security tests and permission matrix |
| Scalability | Support agreed peak traffic and booking contention | Load and concurrency tests |
| Recovery | Agree recovery time and recovery point with operations | Restore and rollback exercise |
| Privacy | Approved retention and deletion rules | Data inventory and access review |

Set measurable traffic, latency and availability budgets after discovery. No SLO is guaranteed by this scaffold.
