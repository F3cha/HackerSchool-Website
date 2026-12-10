import { ArrowRight, Check, FileText, FolderGit2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { apiPost } from "../../api/client";
import type { Activity, BlogPost, Project, User } from "../../api/types";
import { useApi } from "../../api/useApi";
import { Badge, LoadError, SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { localeFor } from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";

const NEXT_WORKSHOPS = 5;

type ReviewItem = { kind: "blogpost" | "project"; id: number; title: string; author: string | null; createdAt: string };

/** /admin: a few numbers, what's waiting for approval, and the next workshops. */
export default function AdminOverview() {
  const { t, lang } = useLanguage();
  const users = useApi<User[]>("/api/admin/users");
  const activities = useApi<Activity[]>("/api/activities/all");
  const posts = useApi<BlogPost[]>("/api/blogposts/pending");
  const projects = useApi<Project[]>("/api/projects/pending");

  const now = Date.now();
  const upcoming = (activities.data ?? [])
    .filter((a) => a.status !== "CANCELLED" && new Date(a.endingTime).getTime() > now)
    .sort((a, b) => a.startingTime.localeCompare(b.startingTime));
  const reviews: ReviewItem[] = [
    ...(posts.data ?? []).map((p) => ({ kind: "blogpost" as const, id: p.id, title: p.title, author: p.author?.name ?? null, createdAt: p.createdAt })),
    ...(projects.data ?? []).map((p) => ({ kind: "project" as const, id: p.id, title: p.title, author: p.createdBy?.name ?? null, createdAt: p.createdAt })),
  ].sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const stats = [
    { label: t.admin.overview.members, value: users.data?.filter((u) => u.role !== "CLIENT").length },
    { label: t.admin.overview.clients, value: users.data?.filter((u) => u.role === "CLIENT").length },
    { label: t.admin.overview.upcoming, value: activities.data ? upcoming.length : undefined },
    { label: t.admin.overview.pending, value: posts.data && projects.data ? reviews.length : undefined },
  ];

  const date = new Intl.DateTimeFormat(localeFor(lang), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  return (
    <div className="space-y-8">
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-xs border border-line bg-surface p-5">
            <dt className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{stat.label}</dt>
            <dd className="mt-2 font-heading text-4xl text-fg">
              {stat.value ?? <span className="inline-block h-9 w-12 animate-pulse rounded-xs bg-surface-2 align-middle" />}
            </dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 lg:grid-cols-2">
        <section aria-labelledby="review-queue" className="rounded-xs border border-line bg-surface p-6">
          <h2 id="review-queue" className="text-xl">
            {t.admin.overview.reviewQueue}
          </h2>
          {posts.error || projects.error ? (
            <div className="mt-4">
              <LoadError
                onRetry={() => {
                  posts.reload();
                  projects.reload();
                }}
              />
            </div>
          ) : reviews.length === 0 ? (
            <p className="mt-4 text-fg-muted">{posts.data && projects.data ? t.admin.overview.reviewEmpty : ""}</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {reviews.map((item) => (
                <ReviewRow
                  key={`${item.kind}-${item.id}`}
                  item={item}
                  onApproved={item.kind === "blogpost" ? posts.reload : projects.reload}
                />
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="next-workshops" className="rounded-xs border border-line bg-surface p-6">
          <div className="flex items-center justify-between gap-4">
            <h2 id="next-workshops" className="text-xl">
              {t.admin.overview.nextWorkshops}
            </h2>
            <Link to="/admin/workshops" className="flex items-center gap-1 text-xs uppercase tracking-[0.05em]">
              {t.admin.overview.seeAll}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </Link>
          </div>
          {activities.error ? (
            <div className="mt-4">
              <LoadError onRetry={activities.reload} />
            </div>
          ) : upcoming.length === 0 ? (
            <p className="mt-4 text-fg-muted">{activities.data ? t.admin.overview.noWorkshops : ""}</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {upcoming.slice(0, NEXT_WORKSHOPS).map((activity) => {
                const taken = activity.capacity - activity.freeSeats;
                return (
                  <li key={activity.id} className="py-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-bold text-fg">{activity.name}</p>
                        <p className="text-sm text-fg-muted first-letter:uppercase">{date.format(new Date(activity.startingTime))}</p>
                      </div>
                      {activity.status === "DRAFT" && <Badge tone="grey">{t.admin.workshops.statuses.DRAFT}</Badge>}
                    </div>
                    {/* Seats taken, as a bar */}
                    <div className="mt-2 flex items-center gap-3">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2" aria-hidden>
                        <div className="h-full rounded-full bg-accent" style={{ width: `${Math.min(100, (taken / activity.capacity) * 100)}%` }} />
                      </div>
                      <span className="shrink-0 text-xs text-fg-muted">{t.admin.overview.registered(taken, activity.capacity)}</span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

function ReviewRow({ item, onApproved }: { item: ReviewItem; onApproved: () => void }) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const Icon = item.kind === "blogpost" ? FileText : FolderGit2;

  const approve = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await apiPost(`/api/${item.kind === "blogpost" ? "blogposts" : "projects"}/${item.id}/approve`);
      onApproved();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <li className="flex items-center gap-3 py-3">
      <Icon className="h-5 w-5 shrink-0 text-fg-muted" aria-hidden />
      <div className="min-w-0 flex-1">
        {item.kind === "blogpost" ? (
          <Link to={`/admin/content/blogposts/${item.id}`} className="block truncate font-bold text-fg hover:text-accent">
            {item.title}
          </Link>
        ) : (
          <p className="truncate font-bold text-fg">{item.title}</p>
        )}
        <p className="text-sm text-fg-muted">
          {item.kind === "blogpost" ? t.admin.overview.blogPost : t.admin.overview.project} ·{" "}
          {t.admin.overview.by(item.author ?? t.admin.overview.unknownAuthor)}
        </p>
        {failed && (
          <p role="alert" className="text-sm text-red-300">
            {t.admin.actionError}
          </p>
        )}
      </div>
      <button type="button" onClick={approve} disabled={busy} className={SECONDARY_BUTTON}>
        <Check className="h-3.5 w-3.5" aria-hidden />
        {t.admin.overview.approve}
      </button>
    </li>
  );
}
