# One command surface for people and agents. `make help` lists everything.
DC := docker compose -f infra/docker/compose.yml
.DEFAULT_GOAL := help
.PHONY: help doctor install dev dev-legacy down logs test contract e2e mutation chaos eval docs-check claim new-service mobile-client pr-type hooks-test scripts-test arch-check freshness pr-watch adopt

help:            ## list commands
	@grep -hE '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-14s %s\n", $$1, $$2}'
doctor:          ## check tools, daemon, ports, env
	@scripts/doctor.sh
install:         ## install dependencies and Playwright browser
	pnpm install && pnpm --filter e2e exec playwright install chromium
dev:             ## full stack locally: postgres, mailpit, jaeger, services, web
	$(DC) up -d --build --wait --wait-timeout 180 && echo "web :3000  api :8080  mail :8025  traces :16686"
dev-legacy:      ## stack plus the old app from slop/ behind the gateway
	LEGACY_URL=http://legacy:9000 $(DC) --profile legacy up -d --build --wait --wait-timeout 180
down:            ## stop the stack (keeps data)
	$(DC) --profile legacy down
logs:            ## all logs for one request: make logs id=<request-id>
	@scripts/logs.sh $(id)
test:            ## build, typecheck, unit + integration tests, hook and script tests
	pnpm turbo run build typecheck && pnpm turbo run test --filter './packages/*' --filter './services/*' && node --test .claude/hooks/hooks.test.mjs && node --test scripts/scripts.test.mjs && node scripts/arch-check.mjs
contract:        ## regenerate openapi.json and run contract tests
	pnpm run contract
e2e:             ## Playwright against the running stack (make dev first)
	pnpm --filter e2e test
mutation:        ## mutation testing, score must stay >= 60%
	pnpm --filter @app/identity mutation
chaos:           ## kill a service mid-run and check the rest survives
	@scripts/chaos.sh
eval:            ## everything /sleep-eval runs, report in reports/
	@scripts/sleep-eval.sh
docs-check:      ## doc line budgets, broken links, stale handoffs, lessons to promote
	@scripts/docs-check.sh
arch-check:      ## clean architecture layers and file size limits
	@node scripts/arch-check.mjs
freshness:       ## pinned vs latest versions, checked live
	@node scripts/freshness.mjs
pr-watch:        ## wait for this branch's PR checks, print failing logs
	@scripts/pr-watch.sh $(pr)
hooks-test:      ## test the agent safety hooks
	node --test .claude/hooks/hooks.test.mjs
scripts-test:    ## test repo scripts (arch-check, adopt, docs-check, pr-type-detect)
	node --test scripts/scripts.test.mjs
adopt:           ## overlay the harness onto an existing repo: make adopt dir=../my-app
	@scripts/adopt.sh $(dir)
claim:           ## claim a task: make claim task=012-login lane=identity [budget=4]
	@scripts/claim.sh $(task) $(lane) $(budget)
new-service:     ## scaffold a service: make new-service name=billing port=4003
	@scripts/new-service.sh $(name) $(port)
pr-type:         ## minimum PR type for this branch
	@scripts/pr-type-detect.sh origin/main
mobile-client:   ## generate the Dart API client from openapi.json
	docker run --rm -v $(PWD):/w openapitools/openapi-generator-cli generate -i /w/packages/contracts/openapi.json -g dart -o /w/apps/mobile/lib/data/generated
