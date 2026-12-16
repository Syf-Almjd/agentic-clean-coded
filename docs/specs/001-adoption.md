# Existing repository adoption
User requested clean template and GitHub Spec Kit integration. Preserve existing files,
offer a preview, support empty projects, scope agent context and test repeated installs.
Remove the entire demo stack and its build, deployment and agent assumptions.
- Installer lane (infra) owns scripts/adopt* and scripts/kit*.
- Test lane owns scripts/adoption.test.mjs.
- Context lane owns template/ and docs/adopting-existing-code.md.
- Orchestrator handles removal, maintenance docs, checks, integration and push.
