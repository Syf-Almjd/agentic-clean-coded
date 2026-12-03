# identity
Users, passwords, login tokens. Lane: `identity`. Port 4001.
| Endpoint | Contract |
|---|---|
| POST /register | RegisterRequest → User (201). Sends welcome email via notification, best effort. |
| POST /login | LoginRequest → LoginResponse |
Layers: domain/ → application/ (registerUser, loginUser, ports) → infrastructure/ (pg, scrypt, jwt, http notifier) and http/. Reference implementation for docs/architecture.md.
Env: DATABASE_URL, JWT_SECRET, NOTIFICATION_URL. Tables: `users`. Migrations in `migrations/`, run at startup.
Notification down must not fail registration (chaos test checks this).
Rate limits in `http/rate-limits.ts`: login 5/min per IP+email and 20/min per IP, register 10/min per IP (env `RATE_LIMIT_*`). Counters are per pod, so the real limit is limit × replicas: use the plugin's Redis store for exact limits. `TRUST_PROXY=1` (the gateway); a NetworkPolicy lets only the gateway in.
