# Content: blog posts and projects

- **Project:** what it is (`title`, short `summary` "bio", long `description`), an optional `githubUrl`, who works on it (`members`) and `photos`.
- **Blog post:** news, either about one project (`projectId`) or about the org (no project). Has an optional cover image. `content` is Markdown: the backend stores it as written, and the frontend renders it (no raw HTML, and no images from other sites).
- **Content image:** a picture inside the text of a post or project description. A member uploads it with `POST /api/content-images` (multipart field `image`) and puts the returned `url` in the Markdown as `![description](url)`. It's uploaded before the text is saved, so it belongs to nothing at first:
  - saving a post or project links the images its text mentions, and releases the ones it no longer mentions;
  - an image that's unused for 24 hours is deleted (hourly job), and deleting a post or project deletes its images;
  - each member can have at most 30 unused images at a time;
  - the image is public at its URL from the upload on, even while its post waits for review (the name is random, so it can't be guessed);
  - the data export lists the user's images; deleting an account deletes their unused ones, and images in posts stay with the post.

A project's news is `GET /api/blogposts?projectId={id}`.

## Rules

| | Blog post | Project |
|---|---|---|
| Who creates | any member (member, external member, admin) | any member |
| Who edits / deletes | **author** or admin | **creator** or admin |
| Who sees it while pending | author, admins | creator, its members, admins |

- **Approval:** posts and projects by non-admins start **pending** and are hidden from the public (404) until an admin approves them. Admin content goes live immediately.
- **Edits go back to review:** when a non-admin edits approved content (text, image, new photo), it returns to pending. Removing an image or photo doesn't.
- **Project members:** they must be members (not clients). The creator is always one of them.
- **`githubUrl`** is optional and must look like `https://github.com/owner/repo`. Anything else gets 400, so no `javascript:` or phishing links reach the page.
- **Deleting a project** keeps its blog posts; they become org news.
- **Deleted users:** content only stores user ids, so a deleted author shows as `author: null`, and deleted members drop out of `members`.

## Blog posts (`/api/blogposts`)

| Method | Path | Who | Does |
|---|---|---|---|
| GET | `/api/blogposts?projectId=&page=&size=` | public | Approved posts, newest first (max 50 per page) |
| GET | `/api/blogposts/{id}` | public* | One post (*pending: author/admin only) |
| GET | `/api/blogposts/mine` | member | My posts, any status |
| GET | `/api/blogposts/pending` | admin | Review queue, oldest first |
| POST | `/api/blogposts` | member | Create `{title, content, projectId?}` (201) |
| PUT | `/api/blogposts/{id}` | author/admin | Update |
| PUT | `/api/blogposts/{id}/image` | author/admin | Upload cover image (multipart field `image`) |
| DELETE | `/api/blogposts/{id}/image` | author/admin | Remove cover image |
| POST | `/api/blogposts/{id}/approve` | admin | Approve |
| DELETE | `/api/blogposts/{id}` | author/admin | Delete (204) |

## Projects (`/api/projects`)

| Method | Path | Who | Does |
|---|---|---|---|
| GET | `/api/projects?page=&size=` | public | Approved projects, newest first |
| GET | `/api/projects/{id}` | public* | One project (*pending: creator/members/admin only) |
| GET | `/api/projects/mine` | member | Projects I created or am a member of |
| GET | `/api/projects/pending` | admin | Review queue, oldest first |
| POST | `/api/projects` | member | Create `{title, summary, description, githubUrl?, memberIds}` (201) |
| PUT | `/api/projects/{id}` | creator/admin | Update (replaces the member list) |
| POST | `/api/projects/{id}/photos` | creator/admin | Add a photo (multipart field `photo`) (201) |
| DELETE | `/api/projects/{id}/photos/{photoId}` | creator/admin | Remove a photo |
| POST | `/api/projects/{id}/approve` | admin | Approve |
| DELETE | `/api/projects/{id}` | creator/admin | Delete (204); its posts become org news |

Paged lists return `{ content, page, size, totalElements, totalPages }`.

## Tests

`ContentFlowTest` (H2) covers:

- **Who can post:** clients and anonymous users can't create posts.
- **The approval flow:** pending posts are hidden from the public, approving makes them visible, and an author's edit sends a post back to review.
- **Editing and deleting:** another member gets 403, and an admin can delete anyone's post. Admin posts go live immediately.
- **Projects:**
  - clients are rejected as members, and the creator is added automatically
  - non-GitHub links are rejected
  - members can see a pending project; another member can't edit it
  - photo upload and removal
  - linking a post and filtering by `projectId`
  - deleting a project keeps its posts
- **Content images:** only members upload; an image in a saved post survives cleanup, one removed from the text or never used doesn't, deleting the post deletes it, and the export lists them all.
