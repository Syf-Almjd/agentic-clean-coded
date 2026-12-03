---
description: Adopt an existing project from slop/ into the template without breaking it
---
Follow docs/adopting-existing-code.md exactly. You are the orchestrator.
1. Launch the **archaeologist** for phases 1 to 3. Show the user the map and assumptions and get confirmation before phase 2.
2. If the old app can't run locally, stop and ask the user. Never migrate without a safety net.
3. For phase 4, plan slices in docs/specs/000-adoption.md. Claim the lane `legacy` plus the target lane per slice. Run one **migrator** per slice. Slices in different lanes may run in parallel.
4. Every slice goes through `/review` and `/ship` like any feature.
5. Report progress as: slices moved / total, characterization tests green / total.
$ARGUMENTS
