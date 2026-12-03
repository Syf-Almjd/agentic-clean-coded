# Roadmap

Ideas to make the template stronger. Open an issue to discuss or pick one up.

## Next
| Idea | Why it matters |
|---|---|
| **Go and Python service kits** | The stack guide recommends them. They need the same logs, request IDs, health checks and contract validation as the TypeScript kit. |
| **Dev container and Codespaces** | One click to a working environment, for people and cloud agents alike. |
| **Lesson-to-lint bot** | When a lesson reaches 3 sightings, a bot opens a PR with a proposed lint rule. |
| **Spec-to-test traceability** | Each PR shows every acceptance criterion with the test that proves it. |

## Later
| Idea | Why it matters |
|---|---|
| **Event bus with the outbox pattern** | Reliable async messages between services (NATS or Kafka), with events in `packages/contracts`. |
| **Feature flags** | Turns more `1-two-way` changes into instant switches without a redeploy. |
| **Model benchmark** | Replays past specs against a new model and compares pass rate, cost and time before you switch. |
| **Cost and time dashboard** | Shows token and time budgets per task from claims and handoffs. Spots runaway agents. |
| **Policy as code for risk labels** | Merge rules per label enforced by OPA or GitHub rulesets, not just CI. |
| **SLOs that gate merges** | When an error budget is spent, only `0-trivial` and fix PRs merge. |
| **Supply chain** | SBOM, signed images and provenance on every release. |
