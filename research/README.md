# research/

For projects with unknowns: which approach, which vendor, will it scale, is it possible.
One folder per question: `research/NNN-<topic>/` from `_template.md`.

- `findings.md`: sub-questions, sources, results, options, recommendation.
- `spikes/`: throwaway code to prove a point. Never imported by apps or services. Not built by CI.

The user's approved decision becomes `docs/decisions/NNNN-*.md` and feeds the spec. Then `/plan` can start.
