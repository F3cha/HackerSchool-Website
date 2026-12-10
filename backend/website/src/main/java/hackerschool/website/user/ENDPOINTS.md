# User endpoints

## Public (`/api/members`)

| Method | Path | Does |
|---|---|---|
| GET | `/api/members` | Every member (member, external member, admin), alphabetically: `id, name, role, jobTitle, bio, photoUrl`. No email or phone. Clients are not listed. |

## Admin (`/api/admin/users`)

Every endpoint requires `ROLE_ADMIN` (`@PreAuthorize` on `UserController`).

| Method | Path | Does |
|---|---|---|
| GET | `/api/admin/users?role=` | List all users, or one exact type if `role` is given |
| GET | `/api/admin/users/{id}` | Get one user |
| POST | `/api/admin/users/clients` | Create a client (201) |
| POST | `/api/admin/users/members?role=` | Create a member; `role` is `MEMBER` (default), `EXTERNALMEMBER` or `ADMIN` (201) |
| PUT | `/api/admin/users/{id}` | Update name, email and phone |
| PUT | `/api/admin/users/{id}/profile` | Update a member's `bio` and `jobTitle` (free text, max 100; blank or missing clears it) |
| PUT | `/api/admin/users/{id}/photo` | Upload a member's photo (multipart field `photo`) |
| DELETE | `/api/admin/users/{id}/photo` | Remove a member's photo |
| DELETE | `/api/admin/users/{id}` | Delete a user (204) |

Notes:
- `?role=MEMBER` returns only plain members, not external members or admins.
- Member-only endpoints (`/profile`, `/photo`) return 400 when the user is a client.
- A duplicate email or IST id returns 409.

## Self-service (`/api/users/me`)

Not built yet. These need the logged-in user and come with the auth step.
