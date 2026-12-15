import { CalendarDays, Camera, Mail, Phone, UserRound } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { ApiError, apiRequest, apiUpload } from "../api/client";
import type { Activity, Participation, User } from "../api/types";
import { useApi } from "../api/useApi";
import { Badge, LoadError } from "../components/admin/AdminDialog";
import { localeFor } from "../components/EventCard";
import { initials } from "../components/MemberCard";
import { useAuth } from "../auth/context";
import { useLanguage } from "../i18n/context";
import MyPosts from "../components/MyPosts";
import { EditDetails, YourData } from "./ProfileAccount";

/** /profile: the logged-in user's details and their workshop registrations. */
export default function Profile() {
  const { user } = useAuth();
  const { t, lang } = useLanguage();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  const p = t.profile;
  const joined = new Intl.DateTimeFormat(localeFor(lang), { month: "long", year: "numeric" }).format(new Date(user.createdAt));
  const isMember = user.role !== "CLIENT";

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10">
      <h1 className="sr-only">{p.title}</h1>
      <div className="grid items-start gap-8 lg:grid-cols-[320px_minmax(0,1fr)]">
        {/* Who you are */}
        <section aria-labelledby="profile-details" className="rounded-xs border border-line bg-surface p-6">
          <div className="flex flex-col items-center text-center">
            {isMember ? <ProfilePhoto user={user} /> : <Avatar user={user} />}
            <h2 id="profile-details" className="mt-4 text-2xl">
              {user.name}
            </h2>
            {user.jobTitle && <p className="mt-1 text-fg-muted">{user.jobTitle}</p>}
            <div className="mt-3">
              <Badge tone={isMember ? "green" : "grey"}>{t.admin.roles[user.role]}</Badge>
            </div>
          </div>

          <dl className="mt-6 divide-y divide-line border-t border-line text-sm">
            <Detail icon={<Mail className="h-4 w-4" aria-hidden />} label={p.email} value={user.email} />
            <Detail icon={<Phone className="h-4 w-4" aria-hidden />} label={p.phone} value={user.phoneNumber ?? p.notSet} muted={!user.phoneNumber} />
            {user.istId && <Detail icon={<UserRound className="h-4 w-4" aria-hidden />} label={p.istId} value={user.istId} />}
            <Detail icon={<CalendarDays className="h-4 w-4" aria-hidden />} label={p.joined} value={`${p.joined} ${joined}`} />
          </dl>

          {user.bio && (
            <div className="mt-4 border-t border-line pt-4">
              <p className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{p.bio}</p>
              <p className="mt-2 whitespace-pre-wrap text-sm text-fg">{user.bio}</p>
            </div>
          )}
          <EditDetails user={user} />
        </section>

        <div className="space-y-8">
          <MyWorkshops />
          {isMember && <MyPosts />}
          <YourData />
        </div>
      </div>
    </main>
  );
}

function Avatar({ user }: { user: User }) {
  return user.photoUrl ? (
    <img src={user.photoUrl} alt="" className="h-28 w-28 rounded-full border-2 border-accent object-cover" />
  ) : (
    <div className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-accent font-heading text-4xl text-accent" aria-hidden>
      {initials(user.name)}
    </div>
  );
}

// Same limits as the backend (LocalStorageService, spring.servlet.multipart.max-file-size)
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/**
 * Members only: their photo with "change" and "remove". It's saved right away and shown on the members page;
 * the returned user updates the session, so the navbar avatar changes too.
 */
function ProfilePhoto({ user }: { user: User }) {
  const { t } = useLanguage();
  const { updateUser } = useAuth();
  const p = t.profile;
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (request: () => Promise<User>) => {
    setBusy(true);
    setError(null);
    try {
      updateUser(await request());
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? p.photoErrors.type : p.photoErrors.failed);
    } finally {
      setBusy(false);
    }
  };

  const choose = (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return setError(p.photoErrors.type);
    if (file.size > MAX_PHOTO_BYTES) return setError(p.photoErrors.size);
    save(() => apiUpload<User>("PUT", "/api/users/me/photo", "photo", file));
  };

  return (
    <div className="flex flex-col items-center">
      {/* The picture itself also opens the file picker */}
      <label htmlFor={inputId} className={`group relative cursor-pointer rounded-full ${busy ? "pointer-events-none opacity-60" : ""}`} title={p.changePhoto}>
        <Avatar user={user} />
        <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden>
          <Camera className="h-7 w-7 text-fg" />
        </span>
      </label>
      <input
        id={inputId}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        className="sr-only"
        disabled={busy}
        onChange={(e) => {
          choose(e.target.files?.[0]);
          // Picking the same file again should still trigger a change
          e.target.value = "";
        }}
      />
      <div className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs">
        <label htmlFor={inputId} className="cursor-pointer font-bold uppercase tracking-[0.05em] text-accent hover:text-fg">
          {busy ? p.photoSaving : user.photoUrl ? p.changePhoto : p.addPhoto}
        </label>
        {user.photoUrl && !busy && (
          <button
            type="button"
            onClick={() => save(() => apiRequest<User>("DELETE", "/api/users/me/photo"))}
            className="font-bold uppercase tracking-[0.05em] text-fg-muted hover:text-red-300"
          >
            {p.removePhoto}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 max-w-[16rem] text-xs text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

function Detail({ icon, label, value, muted = false }: { icon: ReactNode; label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-center gap-3 py-3">
      <span className="text-fg-muted">{icon}</span>
      <dt className="sr-only">{label}</dt>
      <dd className={`min-w-0 truncate ${muted ? "text-fg-muted" : "text-fg"}`} title={label}>
        {value}
      </dd>
    </div>
  );
}

/** The user's live registrations, upcoming first, then the ones that already happened. */
function MyWorkshops() {
  const { t, lang } = useLanguage();
  const p = t.profile;
  const mine = useApi<Participation[]>("/api/activities/participations/mine");
  // Only the workshops the user is confirmed in or awaiting payment for; the registrations give each one's status
  const activities = useApi<Activity[]>("/api/activities/mine");
  const date = new Intl.DateTimeFormat(localeFor(lang), { weekday: "short", day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const live = new Map((mine.data ?? []).filter((p) => p.status !== "CANCELLED").map((p) => [p.activityId, p]));
  const now = Date.now();
  // Already soonest first from the backend
  const rows = (activities.data ?? []).flatMap((activity) => {
    const participation = live.get(activity.id);
    return participation ? [{ participation, activity }] : [];
  });
  const upcoming = rows.filter((row) => new Date(row.activity.endingTime).getTime() >= now);
  const past = rows.filter((row) => new Date(row.activity.endingTime).getTime() < now).reverse();

  const list = (items: typeof rows, faded: boolean) => (
    <ul className="divide-y divide-line">
      {items.map(({ participation, activity }) => (
        <li key={participation.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-3 ${faded ? "opacity-70" : ""}`}>
          <div className="min-w-0 flex-1">
            <Link to={`/workshops/${activity.id}`} className="block truncate font-bold text-fg hover:text-accent">
              {activity.name}
            </Link>
            <p className="text-sm text-fg-muted first-letter:uppercase">{date.format(new Date(activity.startingTime))}</p>
          </div>
          <Badge tone={participation.status === "CONFIRMED" ? "green" : "amber"}>{t.admin.workshops.participantStatuses[participation.status]}</Badge>
        </li>
      ))}
    </ul>
  );

  return (
    <section aria-labelledby="profile-workshops" className="rounded-xs border border-line bg-surface p-6">
      <h2 id="profile-workshops" className="text-xl">
        {p.myWorkshops}
      </h2>
      {mine.error || activities.error ? (
        <div className="mt-4">
          <LoadError
            onRetry={() => {
              mine.reload();
              activities.reload();
            }}
          />
        </div>
      ) : !mine.data || !activities.data ? (
        <div className="mt-4 h-32 animate-pulse rounded-xs bg-surface-2" />
      ) : rows.length === 0 ? (
        <div className="mt-4 rounded-xs border border-dashed border-line-strong p-8 text-center">
          <p className="text-fg-muted">{p.noWorkshops}</p>
          <Link to="/workshops" className="btn mt-4">
            {p.browse}
          </Link>
        </div>
      ) : (
        <div className="mt-4 space-y-6">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{p.upcoming}</h3>
            {upcoming.length ? list(upcoming, false) : <p className="mt-2 text-sm text-fg-muted">{p.noUpcoming}</p>}
          </div>
          {past.length > 0 && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{p.past}</h3>
              {list(past, true)}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
