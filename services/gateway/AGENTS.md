# gateway
The only entry point for clients. Lane: `gateway`. Port 8080.
- `/<prefix>/*` is forwarded to the upstream in `src/routes.ts`, with the prefix stripped and x-request-id kept.
- Unmatched paths go to LEGACY_URL when set (used while adopting code from `slop/`), else 404.
- Sets `x-forwarded-for` to the client IP (overwrites, so clients can't spoof it). `TRUST_PROXY` is a hop count (`1` behind an ingress), never `true`.
- CORS allows WEB_ORIGIN. Auth checks belong here once added.
