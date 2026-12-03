# Deploying

| Env | How | Infra |
|---|---|---|
| local | `make dev` | `infra/docker/compose.yml` |
| preview | automatic per PR, `pr-<n>` namespace | `.github/workflows/preview.yml` |
| staging | merge to `main` | `infra/terraform/envs/staging` + Helm |
| prod | tag `v*`, human approval in GitHub | `infra/terraform/envs/prod` + Helm |

## Layout
- `infra/terraform/modules/` network, cluster (EKS), database (RDS), registry (ECR).
- `infra/terraform/envs/<env>/` wires modules together. One state per env.
- `infra/k8s/charts/service/` one generic Helm chart for every service.
- `infra/k8s/values/<service>.yaml` and `values/<env>.yaml` for overrides.

## Rules
- `terraform plan` output goes in the PR description for any infra change.
- Rollback = `helm rollback <service> <revision>`. Note the revision before deploying.
- Migrations run as a Helm pre-upgrade job. They must be backward compatible with the previous release (expand, then contract).
