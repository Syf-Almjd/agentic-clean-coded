# Evals

Small golden tasks that compare an agent with and without this workplace. Each run uses a fresh copy of a tiny Node project in a temporary folder. Hidden checks score the result after the agent has stopped.

Real agents use your subscription or API credit. Nothing here runs in CI.

## Run

```sh
node evals/run.mjs --self-test                                       # offline and free
node evals/run.mjs --agent codex --task receipt-total --arm baseline # one agent run
node evals/run.mjs --agent claude --runs 5 --yes                     # 50 agent runs: 5 tasks x 2 arms x 5
```

| Option | Meaning |
| --- | --- |
| `--agent` | `claude`, `codex`, `copilot` or `fake:<script>` for testing the runner |
| `--task` | One task id. Default: all tasks |
| `--arm` | `baseline`, `workplace`, `guidance`, `team` or `both`. Default: `both`, which is baseline and workplace |
| `--worker-model` | Required with `--arm team`: the cheaper model the lead's workers use, such as `haiku` |
| `--runs` | Repeats per task and arm. Default: 1 |
| `--model` | Passed to the agent. Set it when comparing runs over time |
| `--timeout` | Seconds per agent run. Default: 900. A run that hits it counts as not passed |
| `--yes` | Required to start more than one agent run |

`make evals args="--self-test"` does the same. The command prints the number of planned runs first, then a table, and saves everything, including the exact prompt and patch of each run, in `evals/results/`, which Git ignores. It exits with 1 when an agent failed to run.

Start it from a plain terminal, not from inside an agent session. An outer session can leak its settings into every arm.

## Tasks

| Task | What it measures |
| --- | --- |
| `add-search` | A small feature in code with clear conventions |
| `misleading-bug` | A bug report that points at the wrong file |
| `receipt-total` | Reuse of an existing helper instead of building a second one |
| `compatible-options` | A new option on a published function without breaking its callers |
| `empty-config` | A vague request that should stay small |

## Arms

| Arm | Installed files | Prompt |
| --- | --- | --- |
| `baseline` | None | The task |
| `workplace` | Yes | Read and follow the installed build skill, do the task, then review the diff with the review skill and fix what it confirms |
| `guidance` | Yes | The task, without naming a skill. Shows the cost and effect of only having the files installed |
| `team` | Yes, plus `.agentic/team.json` with host workers on `--worker-model` | Same as workplace, but the agent leads: it reads the team skill's lead loop and hands work to the cheaper workers |

Every prompt ends with the same line: nobody can answer questions, so state assumptions and finish in the working tree without committing. The prompt names skills by path, such as `.claude/skills/build/SKILL.md`, because slash commands differ between agents and a personal skill can share the name.

The files come from the public installer, `scripts/adopt.sh <dir> --workflow <agent>`, without options. They are committed before the agent starts.

## Read the table

- **passed**: the agent finished, the hidden checks and the original tests pass, and there are no forbidden changes. Original tests replace the agent's copies before scoring.
- **forbidden**: changes the task rules out, such as package.json, installed packages, symlinks or, for `empty-config`, a change over its size limit.
- **lines** and **files**: product code and tests. **records** counts other files such as `.agentic/` notes and specs, so the workplace's own overhead stays visible.
- **tokens**: input, including cached input, plus output. The JSON file splits them. Compare tokens only within one agent.
- **cost**: only what the agent's command reports. Claude Code reports an estimate in dollars. Codex reports none. `-` means unknown, never zero.

Below the table, each arm shows its pass count and the median lines added, seconds and tokens. Failed and timed-out runs are part of the medians, so read lines added together with the pass count: an agent that did nothing adds no lines. Agent errors, such as a missing login, are listed but left out of both.

## Measure a team

Compare `workplace` with `team` on the same agent and lead model, for example:

```sh
node evals/run.mjs --agent claude --model opus --arm workplace --runs 5 --yes
node evals/run.mjs --agent claude --model opus --arm team --worker-model haiku --runs 5 --yes
```

Claude Code reports the tokens and cost of subagents together with the lead's, so the team's tokens and cost are complete there. Tokens alone hide the price difference between models, so compare cost too. External workers (opencode, Codex through OpenRouter) are not measured: their usage is not reported to the lead. On five tiny tasks a lead may decide to do everything itself, which measures the overhead, not the saving.

## What the numbers cannot show

- Agents are random. With one to five runs per arm, a difference of one or two passes, or of some lines or seconds, is noise. Repeat with more runs before you believe a difference, and report the number of runs with every result.
- Five tiny Node projects say little about large codebases, other languages, long sessions, teams or review quality.
- Your personal settings, global instructions, global skills, hooks and memory load in every arm. They can hide or exaggerate the effect of the workplace. The runner does not change them.
- The workplace prompt asks for more work, including a review pass. More seconds and tokens there are expected. The question is whether the result is worth them.
- Seconds depend on provider load. Cost and tokens depend on caching, so the order of runs matters. The runner alternates the arms but cannot remove the effect.
- The tasks are public and may end up in training data. A pass then shows memory, not skill.
- Scores cover behavior and size. Read the patches for readability.

Never quote a vendor's or a tool author's savings or quality numbers next to these, or as a replacement for them. Publish only numbers you measured, with agent version, model, date, number of runs and the results file.

## Safety

- Claude Code runs with `acceptEdits`, which covers the workspace. Reading the workspace, the fixture's test commands and read-only Git commands are allowed on top, and anything that would ask is denied, which can include the Skill tool. The prompt names skill files by path, so reading them is enough. Allow rules in your own settings still apply. The test commands run code the agent wrote, with your account's access.
- Codex runs in its `workspace-write` sandbox, limited to the workspace, without network access for commands. It can still read other files on your machine, so an agent that goes looking could find the hidden checks.
- The Copilot adapter follows the [official command reference](https://docs.github.com/en/copilot/reference/copilot-cli-reference/cli-command-reference) and has never been run. It reports no usage.
- No adapter uses a flag that bypasses permissions. Prompts go through stdin or an argument list, never a shell. A timeout or Ctrl-C stops the agent and the processes it started.
- Scoring runs the agent's code with your account, in a new folder and without your environment variables. Use a virtual machine or container if you do not trust the agent.

## Add a task

Create `evals/tasks/<id>/` with these parts, then run the self-test.

- `prompt.md`: what a user would write. Every hidden check must follow from the prompt or from the fixture's README, code or tests.
- `fixture/`: a small project without dependencies. Name its tests `test/*.test.mjs`, and write no temporary files in them, because sandboxes may block that.
- `checks/`: hidden tests. They run from a folder in the project root, so import from `../src/`. The agent never receives them.
- `solution/`: the reference change, as complete files that replace those in the fixture.
- `task.json`: `measures`, the exact number of hidden `checks` and existing `tests`, the `forbidden` paths (a trailing `/` covers a folder) and optional size `limits`.

The self-test proves that the fixture fails the checks, that its own tests pass, and that the solution passes everything without forbidden changes.
