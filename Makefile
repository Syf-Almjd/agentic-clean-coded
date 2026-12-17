.PHONY: help adopt check test integration docs-check arch-check freshness speckit vendor evals eval claim pr-watch
help:
	@echo 'make adopt dir=../project [workflow=codex | integration=codex] [credit=0] [dry_run=1]'
	@echo '  with workflow: [guardrails=1] [style= design= research= diagrams= memory= compression=]'
	@echo 'make adopt dir=../project update=1 [dry_run=1]'
	@echo 'Maintainers: make check | integration | freshness | speckit | vendor | evals | eval'
adopt_values := workflow integration style design research diagrams memory compression
export dir $(adopt_values)
adopt:
	@bash scripts/adopt.sh "$$dir" $(if $(filter 1,$(dry_run)),--dry-run) $(if $(filter 1,$(guardrails)),--guardrails) $(if $(filter 1,$(update)),--update) $(if $(filter 0,$(credit)),--no-credit) $(foreach name,$(adopt_values),$(if $($(name)),--$(name) "$$$(name)"))
check: test docs-check arch-check
test:
	node --test scripts/*.test.mjs .claude/hooks/*.test.mjs
integration:
	node --test scripts/integration.mjs
docs-check:
	bash scripts/docs-check.sh
arch-check:
	@set -e; for src in scripts/*.mjs scripts/lib/*.mjs guardrails/*.mjs evals/*.mjs evals/lib/*.mjs workflow/*/scripts/*.mjs .claude/hooks/*.mjs; do node --check "$$src"; test "$$(wc -l < "$$src")" -le 300 || { echo "$$src exceeds 300 lines"; exit 1; }; done
	@test "$$(find template -type f | LC_ALL=C sort)" = "$$(printf '%s\n' template/.agentic/context.md template/AGENTS.md)"
freshness:
	node scripts/freshness.mjs
speckit:
	node scripts/vendor-speckit.mjs
vendor:
	node scripts/vendor.mjs $(args)
evals:
	node evals/run.mjs $(args)
eval: check
	node scripts/freshness.mjs --strict
claim:
	@bash scripts/claim.sh "$(task)" "$(lane)"
pr-watch:
	@bash scripts/pr-watch.sh
