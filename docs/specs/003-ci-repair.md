# CI repair

Fix the failing checks on main while preserving the original README banner. The README must describe the current additive installer and link only to existing files. Workflow lint must run actionlint 1.7.12 from an available official distribution. Acceptance: `make check`, `make freshness`, workflow lint, and `make integration` pass; review the CI diff and record any limitations.
