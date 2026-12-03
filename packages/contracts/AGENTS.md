# contracts
The only coupling between services and clients. Lane: `contracts`.
- Change a schema here first, in its own PR (`2-coordinated`), then the services.
- Never remove or rename a field in one step. Add the new one, migrate callers, then remove.
- Every route goes in `routes` in `src/index.ts`. `make contract` regenerates `openapi.json` (used by the Flutter client) and runs contract tests.
