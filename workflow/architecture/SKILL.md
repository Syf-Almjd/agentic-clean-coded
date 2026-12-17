---
name: architecture
description: Design or improve module boundaries, interfaces and shared domain terms, and record decisions that are hard to undo.
---

Read .agentic/context.md, `GLOSSARY.md` and existing decision records. Trace the current design in code before proposing a new one.

- For module shape, interfaces and test seams, use [codebase design](references/codebase-design.md). Read [deepening](references/DEEPENING.md) to restructure existing modules and [design it twice](references/DESIGN-IT-TWICE.md) when the choice is costly to reverse.
- For terms and rules of the business, use [domain modeling](references/domain-modeling.md) with its [glossary](references/GLOSSARY-FORMAT.md) and [decision record](references/ADR-FORMAT.md) formats.

These references are kept as upstream wrote them. A link to `SKILL.md` inside them means codebase-design.md.

Start with the smallest change that removes a problem you can show: a bug that keeps returning, a change that touches many files, a test that cannot be written. Do not restructure for taste. Follow the project's existing documentation layout if it differs from the references.

Show the options with their cost to callers, tests and migration. Recommend one. Write the glossary or a decision record only when the user agrees. Change code through plan and build.
