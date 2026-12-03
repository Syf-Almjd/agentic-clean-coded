# Changelog

## v0.1.0 — 2026-12-03
First release.

### Workflow
- `/start` interview with a build-only or research-then-build track and an agent-friendly stack proposal the user confirms
- `/research`, `/plan`, `/build`, `/review`, `/ship`, `/sleep-eval`, `/unslop`, `/claim`, `/handoff`, `/lesson`
- 9 subagents, including a blind evaluator, a spec auditor, an archaeologist and a migrator for adopting old code
- Five PR risk labels, detected from the diff in CI

### Safety and collaboration
- Hooks block destructive commands and edits outside a claimed lane, and remind agents to write handoffs
- One claim file per task, handoffs per branch, and a lessons log that merges without conflicts

### Code
- Clean architecture across services, routes → features → lib on web, MVVM on mobile, enforced by `make arch-check`
- Sample identity, notification and gateway services. Next.js web and Flutter mobile apps.
- Zod contracts with generated OpenAPI, contract tests, characterization tests, Playwright, mutation and chaos tests
- Docker Compose, a generic Helm chart, and Terraform for AWS (VPC, EKS, RDS, ECR)
- CI, PR previews, nightly eval, weekly template sync, Dependabot and CodeQL
