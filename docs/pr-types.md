# PR types

Every PR has exactly one label. CI (`scripts/pr-type-detect.sh`) reads the diff and fails if the label is lower than what it detects.

| Label | Meaning | Examples | Merge rule |
|---|---|---|---|
| `0-trivial` | No runtime effect | docs, copy, styles, tests only | auto-merge when green |
| `1-two-way` | Revert fully restores the old state | new endpoint, flagged UI feature | 1 human approval |
| `2-coordinated` | Reversible, but rollback needs ordered steps | migration with down step, contract change, mobile release | 1 approval + rollout and rollback plan in PR |
| `3-one-way` | Side effects that cannot be undone | sends emails, charges money, publishes data | senior approval + staging proof |
| `4-destructive` | Deletes data or infrastructure | drop table, `terraform destroy`, remove volume | 2 approvals, verified backup, a human runs it |

## What CI detects
| Signal in diff | Minimum label |
|---|---|
| only `*.md`, `*.test.ts`, `*.spec.ts`, `*.css`, `research/` | `0-trivial` |
| any other code | `1-two-way` |
| `migrations/`, `packages/contracts/`, `apps/mobile/` | `2-coordinated` |
| `sendMail`, `payments.charge`, `publish(` in non-test code | `3-one-way` |
| `DROP `, `TRUNCATE`, `destroy`, `prevent_destroy = false` | `4-destructive` |
