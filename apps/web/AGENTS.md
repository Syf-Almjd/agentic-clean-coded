# web
Next.js App Router. Lane: `web`. Port 3000. Calls only the gateway (`NEXT_PUBLIC_API_URL`, default http://localhost:8080).
- Validate forms with the same Zod schemas from `@app/contracts` before calling the API.
- Accessible markup: labels on inputs, `role="status"` for success and `role="alert"` for errors. Playwright tests select by role and label.
- Every new screen gets a Playwright flow test and a visual snapshot in `tests/e2e`.
