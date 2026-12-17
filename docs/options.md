# Options

The default setup adds Markdown skills, Spec Kit and two guidance files. It runs nothing in the background. Add the rest only for a problem you have.

```sh
scripts/adopt.sh ../my-project --workflow claude --guardrails --design impeccable --dry-run
```

Run the same command without `--dry-run` to apply it. Run setup again later with another option to add it. Earlier choices stay.

Third-party tools are never downloaded by the installer. It records your choice in `.agentic/workplace.json` and prints the exact command with a tested version. Read what the tool does, then run the command yourself or let your agent run it after you agree. Versions, licenses and commands are in [tools/catalog.json](../tools/catalog.json).

## Credit line

Setup ends `.agentic/context.md` with one line that links to this template, and `/sleep-eval` repeats it at the end of its report. To turn off both, add `--no-credit` at setup or delete the line. Updates never put it back.

## Workers

`--workers opencode` or `--workers codex` records the program that runs [team](team.md) workers on OpenRouter, free or cheap models, and prints its pinned install command.

## Guardrails

`--guardrails` installs small Node.js hooks in `.agentic/guardrails/`:

- **Destructive commands** such as a force push, `git reset --hard` or `DROP TABLE` are blocked. Add an exact command to `allow` in `config.json` to accept it.
- **Secrets** with a known key format are blocked before a commit or edit.
- **Tests** run before the agent finishes, if code changed. Set the command in `config.json`, for example `"test": "npm test"`. It is off until then.
- **Claims** keep parallel agents apart. `node .agentic/guardrails/claim.mjs claim checkout src/checkout` reserves a folder for the current branch in every worktree.

If you already have a hook file, setup leaves it alone and writes `hooks-to-merge.json` for you to add. Codex asks you to trust project hooks once with `/hooks`. The hooks need Node.js on each machine.

This is a safety net. A determined or confused agent can get around it. Keep branch protection, backups and limited credentials.

## Design

Every workflow setup includes the `design-rules` skill. It looks for your `DESIGN.md`, `PRODUCT.md`, tokens and components, and applies a short set of interface rules. Add one steering tool if you want more direction:

| Choice | Use it for | Know first |
| --- | --- | --- |
| `impeccable` | Products that already have an interface | Downloads an engine binary. Offers an edit hook |
| `taste` | Landing pages, portfolios, redesigns | Not for dashboards or multi-step product screens. Needs Chrome. Adds a Stop hook |
| `pro-max` | New products with no design system | Needs Python 3. Suggestions can be generic |

Pick one. Their rules contradict each other, so setup accepts a single choice and `/doctor` warns when it finds more.

## Research

`--research graphify` turns code and docs into a graph that `/research` queries before searching files. It needs Python and uv. Edges marked `EXTRACTED` come from the source. Others are inferred. The skill opens the source before relying on either.

## Diagrams

| Choice | Use it for |
| --- | --- |
| `archify` | Architecture and flows traced from code, in `/plan` and `/review`. Keep the JSON in the repository |
| `diagram-design` | Diagrams for docs, posts and decks |

## Memory, compression and chat style

See [tokens and memory](tokens-and-memory.md).

## Left out on purpose

- **Superpowers, GSD, BMAD and gstack** are complete workflows that would compete with this one. Their useful ideas are built in: fresh contexts, worktrees, evidence before claims, process sized to the work, review lenses, command guards and evals.
- **PPT Master** makes slide decks, which is a separate job. [Install it on its own](https://github.com/hugohe3/ppt-master) if you need it and check the licenses of its dependencies.
- **Automatic merge or deploy.** A person decides that.
