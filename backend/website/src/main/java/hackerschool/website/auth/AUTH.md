# Authentication

Email + password login with JWT. FenixEDU login is not built yet (see the end of this file).

## Endpoints (`/api/auth`)

| Method | Path | Who | Does |
|---|---|---|---|
| POST | `/api/auth/register` | public | Creates a **client** with a password and returns a token (201) |
| POST | `/api/auth/login` | public | Returns a token for email + password, or 401. Locked for 10 min after 3 failures (429) |
| POST | `/api/auth/forgot-password` | public | Emails a reset link. 202 whether or not the email exists; max 2 per email per day, then 429 |
| POST | `/api/auth/set-password` | public | Sets a password from a reset or invite link and logs the user in |
| GET | `/api/auth/me` | logged in | Returns the current user |

The response is:

```json
{ "accessToken": "...", "tokenType": "Bearer", "expiresInSeconds": 7200, "user": { ... } }
```

The frontend sends the token back as `Authorization: Bearer <token>`.

## How it works

- **Tokens** are signed with HS256 using Spring's own JWT support (`spring-boot-starter-oauth2-resource-server`), with no extra library. They carry the user id (`sub`), `email` and `role`, and last 2 hours (`app.jwt.expiration`).
- **Passwords** are stored as bcrypt hashes in `auth_users`. `AuthUser` is the base class for a way to log in, and `ExternalUser` is the email + password kind. A FenixEDU login will be another subclass linked to the same `User`. Deleting a user deletes their logins.
- **Role hierarchy:** `ADMIN` gets everything `MEMBER` and `EXTERNALMEMBER` get, and both of those get everything `CLIENT` gets. It applies to URL rules and to `@PreAuthorize`.
- **Public routes:** register, login, `GET /api/blogposts/**`, `GET /api/activities`, `/files/**` and Swagger. Everything else needs a token.
- **Errors:** a wrong password and an unknown email both return the same 401 message, so nobody can test which emails have accounts. A missing or invalid token gives 401, and a valid token without the role gives 403.

## Login lockout

- **The rule:** 3 wrong passwords in a row lock the login for **10 minutes**. The 3rd failure already answers `429 Too Many Requests` with `Retry-After: 600`, and the message says how many minutes are left. While locked, even the right password gets 429.
- **Counted per email + IP,** so a stranger typing your email wrong locks only their own attempts, not your account everywhere.
- **Reset:** a successful login resets the count. Setting a password (reset or invite link) clears every lock on that email. Failures older than 10 minutes are forgotten.
- **In memory** (`LoginAttemptService`): fine for one server, and a restart clears all locks. Running several instances would need a shared store (DB or Redis).
- **Behind a reverse proxy** (nginx…), set `server.forward-headers-strategy=native` (or `framework`) so the real client IP is used. Otherwise every user shares the proxy's IP, and the lock becomes per email only.

## Password emails

- **Forgot password:** sends a link valid for 30 minutes. At most **2 requests per email per rolling 24 hours** (`PasswordResetLimiter`); the 3rd gets 429 with `Retry-After`. Requests for emails without an account count too, so a 429 doesn't reveal which emails exist. Kept in memory: a restart resets the counts.
- **Invite:** when an admin creates a member (`POST /api/admin/users/members`), the member gets a "set your password" link valid for 7 days.
- **The link:** both point to `{app.mail.frontend-url}/set-password?token=...`. The frontend page posts the token and the new password to `/api/auth/set-password`.
- **Tokens** are random, single use, and stored only as a SHA-256 hash (`password_tokens`). Issuing a new one cancels older unused ones of the same kind.
- **Sending** happens after the transaction commits and off the request thread (`@TransactionalEventListener` + `@Async`), so a slow or failing mail server never breaks the request. `UserService` only publishes a `MemberCreatedEvent`; auth decides to send the invite.

## First admin

On startup, if `ADMIN_EMAIL` is set and **no admin exists yet**, the app creates that admin (named `ADMIN_NAME`) and sends the invite email. The admin opens the link, sets a password, and can then create members. Once any admin exists, this does nothing, so the setting can stay in `.env`. If the email gets lost, use "forgot password" with the same address.

Until the frontend exists, the backend serves a minimal set-password page at `/set-password` (`resources/static/set-password.html`), and `FRONTEND_URL` points to the backend (`http://localhost:8080`). The page removes the token from the address bar and doesn't send it to other sites. Once the frontend has its own `/set-password` page, point `FRONTEND_URL` at the frontend and delete the static page.

## Main classes

| Class | Role |
|---|---|
| `config/SecurityConfig` | Filter chain, role hierarchy, `AuthenticationManager`, JWT encoder/decoder |
| `config/JwtProperties` | `app.jwt.secret` / `app.jwt.expiration` |
| `auth/service/AuthService` | Register, login, current user |
| `auth/service/JwtTokenProvider` | Builds the tokens |
| `auth/service/CustomUserDetailsService` | Loads a password login by email for Spring Security |
| `auth/service/PasswordTokenService` | Issues and consumes reset/invite tokens |
| `auth/service/AuthMailListener` | Sends the reset and invite emails |
| `user/service/AdminBootstrap` | Creates the first admin on startup |
| `auth/service/LoginAttemptService` | Counts failed logins and locks after 3 for 10 minutes |
| `auth/service/PasswordResetLimiter` | Max 2 forgot-password requests per email per day |
| `shared/mail/MailService` | Sends an email; `SmtpMailService` is the SMTP implementation |

## Configuration

| Property | Env var | Notes |
|---|---|---|
| `app.jwt.secret` | `JWT_SECRET` | **Required**, at least 32 bytes. The app refuses to start without it. Never commit the real one. |
| `app.jwt.expiration` | – | Defaults to `2h` |
| `spring.mail.host` / `port` | `MAIL_HOST` / `MAIL_PORT` | Defaults to IST: `mail.tecnico.ulisboa.pt:465` (SSL) |
| `spring.mail.username` / `password` | `MAIL_USERNAME` / `MAIL_PASSWORD` | The full Técnico email (`name@tecnico.ulisboa.pt`) and Técnico password. Never commit them. |
| `app.mail.from` | `MAIL_FROM` | That account's address, or an identity on it (e.g. `name@hackerschool.tecnico.ulisboa.pt`) |
| `app.mail.frontend-url` | `FRONTEND_URL` | Base for links in emails. `http://localhost:8080` (backend page) until the frontend exists |
| `app.bootstrap.admin-email` / `admin-name` | `ADMIN_EMAIL` / `ADMIN_NAME` | First admin, created on startup if none exists (see above) |

For local testing without sending real email, run [Mailpit](https://mailpit.axllent.org/) (`docker run -p 1025:1025 -p 8025:8025 axllent/mailpit`) and set `MAIL_HOST=localhost MAIL_PORT=1025 MAIL_AUTH=false MAIL_SSL=false`. The emails show up at `http://localhost:8025`.

**IST mail works** (checked 2026-12-08: login with the full Técnico email, sending as a `@hackerschool.tecnico.ulisboa.pt` identity, delivered). It currently uses a personal account; for production, prefer an org address from SI. If IST mail stops being an option, point `MAIL_*` at a transactional provider (Brevo, Mailgun, Resend…); no code changes are needed.

## Tests

The integration tests run on in-memory H2. `PasswordFlowTest` swaps in a recording `MailService`, so no email is sent.

`AuthFlowTest` covers:

- register and then log in, with the email matched regardless of upper/lower case
- wrong password and unknown email (401)
- `/me` with a token (200), with no token or a tampered one (401)
- a client calling an admin endpoint (403)
- a duplicate email (409)
- 3 wrong passwords: the 3rd gets 429 with `Retry-After: 600`, and the right password is refused while locked

`LoginAttemptServiceTest` (unit, with a fake clock) covers expiry after exactly 10 minutes, the per email + IP scope, reset on success, forgetting old failures, and clearing after a password change.

`AdminBootstrapTest` covers the first run (admin created, invite sent, the `/set-password` page served, password set, login as `ADMIN`) and a second run doing nothing.

`PasswordResetLimiterTest` (unit, fake clock) covers the rolling 24-hour window, the exact retry time, that blocked requests don't extend the wait, per-email limits and cleanup.

`PasswordFlowTest` covers:

- forgot password: the email is sent, the new password works and the old one doesn't, the link is single use, no email goes to unknown addresses, and the 3rd request in a day gets 429 (also for unknown emails)
- invite: an admin creates a member, the member gets the email, sets a password and logs in as `MEMBER`

## Known gaps

- **Old JWTs stay valid after a password reset** until they expire.
- **FenixEDU login is postponed.** Its OAuth2 (Bennu) is non-standard:
  - Client credentials go as form parameters (`client_secret_post`).
  - The token response has no `token_type` and uses `expires` instead of `expires_in`, so it needs a custom token response converter.
  - The person endpoint takes `?access_token=` in the query string, not a Bearer header.
  - The plan is to find or create the `User` on Fenix login and issue the same JWT as above.
  - References: [FenixEdu API tutorial](https://fenixedu.org/dev/tutorials/use-fenixedu-api-in-your-application/), [OAuth workflow notes](https://github.com/sergiofbsilva/sandbox/blob/master/API.md)
