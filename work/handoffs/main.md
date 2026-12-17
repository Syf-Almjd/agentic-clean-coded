# Main handoff
Updated 2026-12-16
- Reverted bb771e2 and a1d86e2. Confirmed the intermediate tree matched 230ca0e.
- Removed the sample stack. Adoption now installs two guidance files with optional official Spec Kit skills.
- Verified preview, repeated adoption and real spec creation in a disposable Git repository with existing instructions.
- Spec Kit v1.5.1 tested for Codex, Claude Code and Copilot. Keep the CI pin and installation examples aligned.
- Restored the README banner exactly from c473903, preserving its original flow and text. Rewrote the README for the current additive installer, removed four dead links, and replaced the failing actionlint Docker pull with a checksummed upstream release. `make check`, `make freshness`, actionlint, and real Specify CLI integration pass locally.

Updated 2026-12-17
- Releasing v0.4.0 from main: the first release of the additive installer, with a breaking change from v0.3.0. `make check`, `make freshness` and `make integration` (Specify 1.5.1) passed on da0d18c.
