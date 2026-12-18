# HackerSchool Website

The website of [HackerSchool](https://github.com/HackerSchool), the student tech association at Instituto Superior Técnico.

People can browse and sign up for workshops, meet the members, and read about projects. Members publish blog posts and projects, and admins run everything from an admin console.

## What's inside

| Folder | What it is |
| --- | --- |
| `backend/website` | REST API: Java 21, Spring Boot, PostgreSQL |
| `frontend` | The site: React, TypeScript, Vite, Tailwind |

**Features**

- Workshops: calendar, sign-up (free for members), payment tracking, photos
- Accounts: register, log in, password reset by email, profile with photo
- Members page, blog posts and projects, with admin approval
- Admin console: workshops with participants and revenue, content review, users
- Privacy: privacy page, data download and account deletion (GDPR)
- Portuguese and English

## Running it locally

You need **Java 21**, **Node 20+** and **Docker**.

### 1. Backend

```bash
cd backend/website
cp .env.example .env      # then fill in the values (see below)
docker compose up -d      # starts PostgreSQL on port 5433
./gradlew bootRun         # API on http://localhost:8080
```

In `.env`, at least set:

- `DB_PASSWORD`: any password for the local database
- `JWT_SECRET`: 32+ random characters (`python -c "import secrets; print(secrets.token_urlsafe(48))"`)
- `MAIL_*`: an email account to send password links (or use [Mailpit](https://mailpit.axllent.org/) locally, see `.env.example`)
- `ADMIN_EMAIL` and `ADMIN_NAME`: on the first run you get an email to set the first admin's password

### 2. Frontend

```bash
cd frontend
npm install
npm run dev               # site on http://localhost:5173
```

The dev server forwards `/api` and `/files` to the backend, so open **http://localhost:5173**.

## Useful commands

| Where | Command | Does |
| --- | --- | --- |
| `backend/website` | `./gradlew test` | Runs the backend tests (in-memory database, no Docker needed) |
| `frontend` | `npm run build` | Type-checks and builds the site into `dist/` |
| `backend/website` | `docker compose down -v` | Stops the database and wipes its data |

API docs (Swagger) are at http://localhost:8080/swagger-ui.html while the backend runs.

## How it fits together

- The frontend talks to the backend over `/api`. Logging in returns a token (valid for 2 hours) that's sent with every request.
- Uploaded images are saved in `backend/website/uploads/` (gitignored) and served at `/files/...`. They're never stored as sent: each one is shrunk to at most 1920 px, turned upright and re-encoded, which also drops metadata such as a photo's GPS location.
- Emails link to the frontend (`FRONTEND_URL`), e.g. `/set-password?token=...`.

More detail on each part of the backend:

- [Login, accounts and emails](backend/website/src/main/java/hackerschool/website/auth/AUTH.md)
- [Blog posts and projects](backend/website/src/main/java/hackerschool/website/content/CONTENT.md)
- [User management](backend/website/src/main/java/hackerschool/website/user/ENDPOINTS.md)

## Before going live

- Set `FRONTEND_URL` to the real site address, so email links don't point to localhost.
- Keep `uploads/` on a persistent disk and back it up together with the database.
- Use strong, real values for `JWT_SECRET` and `DB_PASSWORD`.

## Contributing

Commit messages follow `type(module): summary`, e.g. `feat(activity): workshop photos`.
