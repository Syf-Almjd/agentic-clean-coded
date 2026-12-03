# Contributing

Thanks for helping. People and agents follow the same rules here.

1. Read [AGENTS.md](AGENTS.md) and [docs/hard-rules.md](docs/hard-rules.md).
2. Open an issue first for anything bigger than a small fix, so we can agree on the approach.
3. Branch as `<you>/<short-topic>`. Keep each PR to one concern.
4. Before pushing, run:
   ```
   make test contract arch-check docs-check
   ```
5. Open the PR with the template, and add exactly one risk label from [docs/pr-types.md](docs/pr-types.md).

## What makes a good change here
- **Simple.** The smallest change that solves the problem. See "Keep it simple" in [docs/architecture.md](docs/architecture.md).
- **Tested.** Behaviour tests, not tests of mocks.
- **Short docs.** If you add a rule, remove one that no longer earns its place.
- **Template-wide.** Changes should help every project created from this template, not just one stack.
