import { PenLine, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { apiRequest } from "../api/client";
import type { BlogPost } from "../api/types";
import { useApi } from "../api/useApi";
import { useLanguage } from "../i18n/context";
import { Badge, ConfirmDialog, DANGER_BUTTON, LoadError, SECONDARY_BUTTON } from "./admin/AdminDialog";
import { localeFor } from "./EventCard";

/** Profile, members only: every post the user wrote, published or waiting for review, with edit and delete. */
export default function MyPosts() {
  const { t, lang } = useLanguage();
  const m = t.profile.myPosts;
  // Newest first, any status
  const { data: posts, error, reload } = useApi<BlogPost[]>("/api/blogposts/mine");
  const [deleting, setDeleting] = useState<BlogPost | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "short", year: "numeric" });

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    setDeleteError(null);
    try {
      await apiRequest("DELETE", `/api/blogposts/${deleting.id}`);
      setDeleting(null);
      reload();
    } catch {
      setDeleteError(m.deleteFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="profile-posts" className="rounded-xs border border-line bg-surface p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="profile-posts" className="text-xl">
          {m.title}
        </h2>
        {posts && posts.length > 0 && (
          <Link to="/blog/new" className={SECONDARY_BUTTON}>
            <PenLine className="h-3.5 w-3.5" aria-hidden />
            {m.write}
          </Link>
        )}
      </div>

      {error ? (
        <div className="mt-4">
          <LoadError onRetry={reload} />
        </div>
      ) : !posts ? (
        <div className="mt-4 h-32 animate-pulse rounded-xs bg-surface-2" />
      ) : posts.length === 0 ? (
        <div className="mt-4 rounded-xs border border-dashed border-line-strong p-8 text-center">
          <p className="text-fg-muted">{m.empty}</p>
          <Link to="/blog/new" className="btn mt-4">
            <PenLine className="h-4 w-4" aria-hidden />
            {m.write}
          </Link>
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {posts.map((post) => (
            <li key={post.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
              <div className="min-w-0 flex-1">
                <Link to={`/blog/${post.id}`} className="block truncate font-bold text-fg hover:text-accent">
                  {post.title}
                </Link>
                <p className="text-sm text-fg-muted">
                  {date.format(new Date(post.createdAt))} · {post.project ? post.project.title : t.blog.blogPost}
                </p>
              </div>
              <Badge tone={post.approved ? "green" : "amber"}>{post.approved ? m.published : m.pending}</Badge>
              <div className="flex gap-2">
                <Link to={`/blog/${post.id}/edit`} className={SECONDARY_BUTTON}>
                  <PenLine className="h-3.5 w-3.5" aria-hidden />
                  {m.edit}
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setDeleteError(null);
                    setDeleting(post);
                  }}
                  className={DANGER_BUTTON}
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  {m.delete}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {deleting && (
        <ConfirmDialog
          title={m.deleteTitle}
          text={m.deleteText(deleting.title)}
          confirmLabel={m.deleteConfirm}
          cancelLabel={m.keep}
          busy={busy}
          error={deleteError}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}
