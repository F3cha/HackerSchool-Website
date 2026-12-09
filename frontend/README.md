# HackerSchool website: frontend

Not scaffolded yet. This file lists what the frontend needs from the backend (`backend/website`).

## Backend

- **Running it:** `http://localhost:8080`. Start the database with `docker compose up -d`, then run `./gradlew bootRun` (both from `backend/website`).
- **API docs:** Swagger UI at `http://localhost:8080/swagger-ui.html`.
- **Reference docs:**
  - `backend/website/src/main/java/hackerschool/website/auth/AUTH.md`: login, register, password emails, lockout
  - `backend/website/src/main/java/hackerschool/website/content/CONTENT.md`: blog posts and projects
  - `backend/website/src/main/java/hackerschool/website/user/ENDPOINTS.md`: admin user management

## Things the frontend must handle

- **Auth:** `POST /api/auth/login` returns `{ accessToken, expiresInSeconds, user }`. Send the token back on every request as `Authorization: Bearer <accessToken>`. It expires after 2 hours, and there are no refresh tokens yet, so send the user to login on a 401.
- **Errors** are RFC 9457 problem details: show `detail` to the user.
  - 401: not logged in or wrong password
  - 403: not allowed
  - 404: not found, or pending content the user can't see
  - 409: conflict, e.g. email already in use
  - 429: login locked; show the message, and `Retry-After` gives the seconds left
- **`/set-password?token=...` page:** password-reset and invite emails link here. It posts `{ token, password }` to `/api/auth/set-password`. Until this page exists, the backend serves a temporary one. Once it exists, set `FRONTEND_URL` in `backend/website/.env` to this app's URL and delete `backend/website/src/main/resources/static/set-password.html`.
- **Images:** responses contain paths like `/files/projects/abc.jpg`, served by the backend. Prefix them with the backend URL, or proxy `/files` and `/api` to it in development.
- **CORS is not configured yet.** If this app runs on another port (e.g. 5173), either proxy `/api` and `/files` to `http://localhost:8080` in the dev server, or ask for CORS to be enabled in the backend.
