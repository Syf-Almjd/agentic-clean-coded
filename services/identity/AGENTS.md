# identity
Users, passwords, login tokens. Lane: `identity`. Port 4001.
| Endpoint | Contract |
|---|---|
| POST /register | RegisterRequest → User (201). Sends welcome email via notification, best effort. |
| POST /login | LoginRequest → LoginResponse |
Layers: domain/ → application/ (registerUser, loginUser, ports) → infrastructure/ (pg, scrypt, jwt, http notifier) and http/. Reference implementation for docs/architecture.md.
Env: DATABASE_URL, JWT_SECRET, NOTIFICATION_URL. Tables: `users`. Migrations in `migrations/`, run at startup.
Notification down must not fail registration (chaos test checks this).
Rate limits in `http/routes.ts`: login 5/min per IP+email, register 10/min per IP (env `RATE_LIMIT_LOGIN_PER_MIN`, `RATE_LIMIT_REGISTER_PER_MIN`). In memory per pod; use the plugin's Redis store with several replicas. `TRUST_PROXY=true` because only the gateway reaches it.
