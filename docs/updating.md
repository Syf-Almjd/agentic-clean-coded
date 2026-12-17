# Updating

Ask your agent for **`/update-brain`**. It looks at this project's releases, the tools you chose and the official docs of your agent. Then it shows one numbered list of what would change and why, and waits for your answer. Afterwards it tells you what changed, what it left alone and how to undo it.

It checks only [verified sources](../workflow/update-brain/references/sources.md) and never runs on its own.

## What happens to your edits

Setup records each installed file and its hash in `.agentic/workplace.json`. Commit that file.

| Your copy | Result |
| --- | --- |
| Unchanged since setup | Updated, or removed if it is no longer used |
| Edited by you | Kept. The agent shows what is new and offers a merge |
| Deleted by you | Stays deleted |
| `.agentic/context.md` and guardrail settings | Never replaced |

If an update fails, every file goes back to how it was. If it was killed halfway, look for files ending in `.agentic-backup`. Those are your originals.

Hashes cover exact bytes. If Git converts line endings on your machine, every file looks edited and is kept. Add these lines to `.gitattributes`, using your agent's skills folder:

```text
.agentic/** text eol=lf
.specify/** text eol=lf
.claude/skills/** text eol=lf
```

## Without an agent

Get a newer copy of this repository, then preview and apply from there:

```sh
scripts/adopt.sh ../my-project --update --dry-run
scripts/adopt.sh ../my-project --update
```

## From version 0.4 or earlier

Those projects have no `.agentic/workplace.json`, and setup reports a `Workflow conflict` for each older skill. The installer cannot tell whether you edited them, so it changes nothing.

1. Commit your work.
2. Compare the listed skill folders with [version 0.4.0](https://github.com/Syf-Almjd/agentic-clean-coded/tree/v0.4.0/workflow). Save the ones you edited somewhere else.
3. Delete those old skill folders and run setup again.
4. Merge your edits back.

In Claude Code, `ship` becomes `deliver`. Claude Code reserves the name `ship` and does not load a project skill that uses it.
