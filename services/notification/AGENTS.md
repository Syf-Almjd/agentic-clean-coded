# notification
Sends emails. Lane: `notification`. Port 4002. **Every send is a one-way action** (PR type 3 when you change what or when it sends).
| Endpoint | Contract |
|---|---|
| POST /emails | SendEmailRequest → SendEmailResponse (202) |
Env: SMTP_URL (Mailpit locally: smtp://localhost:1025, UI at :8025), MAIL_FROM. Templates in `src/templates.ts`.
