---
description: Open the PR with the right type label
---
1. Run `make test contract e2e docs-check`. All must pass.
2. Run `scripts/pr-type-detect.sh origin/main` to get the minimum PR type. Pick that type or higher, per docs/pr-types.md.
3. Delete finished claims in work/claims/. Update the handoff.
4. Open the PR with .github/pull_request_template.md filled in: type label, spec link, test evidence, rollback plan for type 2 and above, `terraform plan` for infra.
5. Never merge it yourself.
