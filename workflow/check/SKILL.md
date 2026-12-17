---
name: check
description: Prove a change works where unit tests cannot - in a browser, for accessibility, API contracts, data migrations or a mobile app.
---

Unit tests show behavior through code. They do not show that the page looks right, a client still works or a migration can be undone. Choose only what the change touches:

| Change | Guide |
| --- | --- |
| Web page or component | [Browser and accessibility](references/browser.md) |
| HTTP, GraphQL, RPC, events or a published package | [Contracts](references/contracts.md) |
| Schema, stored data or backfill | [Migrations](references/migrations.md) |
| Flutter app | [Flutter](references/flutter.md) |

Use the tools and commands the project already has. Propose a new dependency separately and explain what it adds. Run against local or disposable environments with made-up data. Never use production data, accounts or credentials without explicit approval.

For each claim, name what would prove it, run it on the current code, read the full result, then report. "Should work" is not a result. A check you could not run is listed as not run, with the reason.

Report a table of claim, check, result and evidence path. Put screenshots and logs in `.agentic/evidence/<task>/` and suggest ignoring that folder in Git. Redact personal data and secrets. Suggest review or the ship skill next.
