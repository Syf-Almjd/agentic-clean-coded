# Source

GitHub, [Spec Kit v1.5.1](https://github.com/github/spec-kit/tree/76b80b5f439b7413978c2b28c752a09f92918b3e), MIT (see LICENSE).

Each agent folder is the unmodified output of `specify init --here --integration <agent> --non-interactive --ignore-agent-tools`.

- `<agent>/specify/` from `.specify/`
- `<agent>/skills/` from the agent's project skills folder

Never edit these files by hand. To refresh, install the new `specify` release, run `make speckit`, then update LICENSE, this file and the version in `.github/workflows/ci.yml`.
