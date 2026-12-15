// Shapes returned by the backend (backend/website)

export type Role = "MEMBER" | "EXTERNALMEMBER" | "ADMIN" | "CLIENT";

/** GET /api/members: public info only, no email or phone */
export type PublicMember = {
  id: number;
  name: string;
  role: Exclude<Role, "CLIENT">;
  jobTitle: string | null;
  bio: string | null;
  photoUrl: string | null;
};

/** The logged-in user (GET /api/auth/me). istId, jobTitle, bio and photoUrl are only set for members. */
export type User = {
  id: number;
  name: string;
  email: string;
  phoneNumber: string | null;
  role: Role;
  createdAt: string;
  istId: string | null;
  jobTitle: string | null;
  bio: string | null;
  photoUrl: string | null;
};

/**
 * One user's registration for an activity. PENDING_PAYMENT holds the seat for 30 minutes (paid activities, clients only);
 * members are confirmed right away.
 */
export type Participation = {
  id: number;
  activityId: number;
  userId: number;
  status: "PENDING_PAYMENT" | "CONFIRMED" | "CANCELLED";
  createdAt: string;
  confirmedAt: string | null;
};

/** Author/creator on content; null when that user was deleted */
export type PersonSummary = { id: number; name: string; photoUrl: string | null };

/** One page of a list, e.g. GET /api/blogposts. `page` starts at 0. */
export type Page<T> = { content: T[]; page: number; size: number; totalElements: number; totalPages: number };

/** GET /api/blogposts (a Page), /{id}, and /all and /pending (admin). `project` is null for org news. */
export type BlogPost = {
  id: number;
  title: string;
  content: string;
  imageUrl: string | null;
  approved: boolean;
  author: PersonSummary | null;
  project: { id: number; title: string } | null;
  createdAt: string;
  updatedAt: string;
};

/** GET /api/projects (a Page), /{id}, and /all and /pending (admin). `description` is Markdown; the first photo is the cover. */
export type Project = {
  id: number;
  title: string;
  summary: string;
  description: string;
  githubUrl: string | null;
  approved: boolean;
  createdBy: PersonSummary | null;
  members: PersonSummary[];
  photos: { id: number; url: string }[];
  createdAt: string;
  updatedAt: string;
};

/** POST/PUT /api/activities (admin). Times are local, "2026-12-12T14:00". */
export type ActivityInput = {
  name: string;
  description: string | null;
  location: string | null;
  startingTime: string;
  endingTime: string;
  applicationDeadline: string;
  capacity: number;
  priceCents: number;
};

/** POST /api/auth/login, /register and /set-password */
export type AuthResponse = {
  accessToken: string;
  tokenType: "Bearer";
  expiresInSeconds: number;
  user: User;
};

/** GET /api/activities: published workshops and events, soonest first. Times are local (no timezone). */
export type Activity = {
  id: number;
  name: string;
  description: string | null;
  location: string | null;
  startingTime: string;
  endingTime: string;
  applicationDeadline: string;
  capacity: number;
  freeSeats: number;
  priceCents: number;
  status: "DRAFT" | "PUBLISHED" | "CANCELLED";
  photoUrl: string | null;
};
