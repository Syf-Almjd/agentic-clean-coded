# identity
Users, passwords, login tokens. Lane: `identity`. Port 4001.
| Endpoint | Contract |
|---|---|
| POST /register | RegisterRequest → User (201). Sends welcome email via notification, best effort. |
| POST /login | LoginRequest → LoginResponse |
Layers: domain/ → application/ (registerUser, loginUser, ports) → infrastructure/ (pg, scrypt, jwt, http notifier) and http/. Reference implementation for docs/architecture.md.
Env: DATABASE_URL, JWT_SECRET, NOTIFICATION_URL. Tables: `users`. Migrations in `migrations/`, run at startup.
Notification down must not fail registration (chaos test checks this).
