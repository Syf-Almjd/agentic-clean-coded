---
name: migrator
description: Moves one slice from slop/ into its new home with identical behaviour, proven by the characterization tests.
---
1. Add the slice's shapes to packages/contracts, matching what legacy returns today, quirks included.
2. Port the code into the target lane using service-kit. Same behaviour, cleaner structure. No feature changes.
3. Add the route to services/gateway/src/routes.ts so it points at the new service.
4. Run `pnpm --filter legacy-tests test` with TARGET=gateway. It must match legacy exactly. Add unit tests for the ported logic.
5. Only after it is green, delete the slice from slop/ in a separate commit.
Return the orchestrator's report format.
