# Email setup (optional)

Email is **off by default** (`MAIL_DRIVER=none`). Without it the platform still works: administrators issue one-time password-reset links from the admin panel, and email verification is not enforced. Turn email on if you want self-service password reset and email verification.

Set these in `backend/.env`, then restart the backend. Never commit real values.

| Driver | What it does |
|---|---|
| `none` | Email off. Features that need it say so; nothing pretends to be sent. |
| `console` | Development only. Prints each email to the backend window. Ignored when `NODE_ENV=production`. |
| `webhook` | POSTs `{from,to,subject,text}` as JSON to `MAIL_WEBHOOK_URL` (https required in production). |
| `smtp` | Sends through any SMTP server. Needs no extra software. |

## SMTP (the usual choice)
```
MAIL_DRIVER=smtp
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURITY=starttls
SMTP_USER=you@gmail.com
SMTP_PASS=your-app-password
MAIL_FROM="SkillBridge <you@gmail.com>"
```
- `SMTP_SECURITY=starttls` (port 587) upgrades to an encrypted connection **before** sending your password, and refuses to continue if the server does not offer it. `implicit` (port 465) is encrypted from the first byte. `none` is only for a local test server (for example MailHog on port 1025) and is **refused in production**.
- Certificates are verified against the system trust store. A server with an untrusted certificate is rejected, not silently accepted.
- Gmail and Outlook require an **app password** (create one in your account security settings), not your normal password. Your provider's own documentation has the current host and port.
- `MAIL_FROM` should be an address your provider allows you to send from, or messages may be rejected or marked as spam.

## Check it works
From the project folder: `npm run mail:probe -- you@example.com`. It sends one real email and prints success or the reason it failed. The password is never printed.

## What has and has not been verified
- **Verified** (automated tests against a local fake SMTP server using real TLS handshakes): the exact SMTP conversation, STARTTLS before credentials, STARTTLS required, untrusted certificates rejected, AUTH PLAIN and AUTH LOGIN, header-injection refusal, UTF-8 subjects and names, timeouts, errors that never contain the password, and the rule that plaintext SMTP is never used in production.
- **NOT verified against a real provider** (needs your account and network access). `npm run mail:probe` is that test. Until you run it, real email delivery is **unconfirmed**.

## Related
`CLIENT_ORIGIN` must be the address people use to open the site; it is used to build the links inside emails. In development, opening the site as `localhost`, `127.0.0.1` or `[::1]` all work.
