# Installer architecture

The Bash entry point delegates to Node built-ins. Keep argument handling, detection, planning and writes easy to audit. Inspect known markers in the selected directory only. Treat project input as data.

The base payload lives in template/. Generated hints belong in the context file. Keep both files short enough to review together. Never ship this repository's own instructions.

`--workflow` installs the seven named skill directories from workflow/ into the selected agent's project skills folder. Keep each skill's references and license together. The installer skips identical files and rejects conflicting contents before writing. Review upstream changes against the commit recorded in each UPSTREAM.md.

`--integration` stages official Spec Kit output separately. Choose one option per invocation. Validate destinations before copying. Keep upstream skills and templates together. A preview uses the same planning path as installation.

Prefer plain code and short functions. Keep source files within 300 lines. Add abstractions only for repeated behavior.
