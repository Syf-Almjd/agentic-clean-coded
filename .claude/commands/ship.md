---
description: Open the PR with the right type label, then see it through CI
---
1. Run `make test contract e2e docs-check arch-check`. All must pass.
2. Run `make freshness`. If you added or upgraded anything, it must be on its latest major or the PR says why not.
3. If `.github/workflows/` changed, the `lint workflows` job must pass (actionlint).
4. Run `scripts/pr-type-detect.sh origin/main` to get the minimum PR type. Pick that type or higher, per docs/pr-types.md.
5. Delete finished claims in work/claims/. Update the handoff.
6. Open the PR with .github/pull_request_template.md filled in: type label, spec link, test evidence, rollback plan for type 2 and above, `terraform plan` for infra.
7. Run `/pr-check`. You are not finished until it reports all green.
8. Never merge it yourself.
