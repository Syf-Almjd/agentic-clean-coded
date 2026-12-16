# web
Next.js App Router. Lane: `web`. Port 3000. Calls only the gateway (`NEXT_PUBLIC_API_URL`, default http://localhost:8080).

| Folder | Role | May import |
|---|---|---|
| `app/` | routes, thin: compose features | `features/` |
| `features/<name>/` | `use-<name>.ts` view-model (state, actions), `*.tsx` views (markup only) | `lib/`, `@app/contracts` |
| `lib/api.ts` | the only network code, validates with contracts | `@app/contracts` |

- Accessible markup: labels on inputs, `role="status"` for success, `role="alert"` for errors. Playwright selects by role and label.
- Every new screen gets a Playwright flow test and a visual snapshot in `tests/e2e`.
