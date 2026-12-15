import { ArrowLeft, Check, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiPost, apiRequest } from "../../api/client";
import type { BlogPost } from "../../api/types";
import { useApi } from "../../api/useApi";
import { Badge, ConfirmDialog, DANGER_BUTTON, LoadError } from "../../components/admin/AdminDialog";
import { FormError } from "../../components/AuthForm";
import BlogArticle from "../../components/BlogArticle";
import { localeFor } from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";

/** /admin/content/blogposts/:id: the whole post as readers will see it, to review it before approving. */
export default function AdminBlogPost() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const navigate = useNavigate();
  // Admins also get pending posts from this endpoint
  const { data: post, error, reload } = useApi<BlogPost>(`/api/blogposts/${id}`);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const c = t.admin.content;
  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

  const run = async (action: () => Promise<unknown>, after: () => void) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      after();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-label={t.admin.overview.blogPost}>
      <Link to="/admin/content" className="mb-5 inline-flex items-center gap-2 text-sm">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {c.backToList}
      </Link>

      {error ? (
        <LoadError onRetry={reload} />
      ) : !post ? (
        <div className="h-96 animate-pulse rounded-xs bg-surface" />
      ) : (
        <>
          {/* Review bar: status and actions stay apart from the post itself */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xs border border-line bg-surface px-5 py-3">
            <Badge tone={post.approved ? "green" : "amber"}>{post.approved ? c.approved : c.pending}</Badge>
            <div className="flex flex-wrap gap-2">
              {!post.approved && (
                <button type="button" onClick={() => run(() => apiPost(`/api/blogposts/${post.id}/approve`), reload)} disabled={busy} className="btn disabled:opacity-70">
                  <Check className="h-4 w-4" aria-hidden />
                  {t.admin.overview.approve}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setDeleting(true);
                }}
                className={DANGER_BUTTON}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                {c.delete}
              </button>
            </div>
          </div>

          {actionError && !deleting && (
            <div className="mb-4">
              <FormError message={actionError} />
            </div>
          )}

          <BlogArticle
            post={post}
            heading="h2"
            date={
              <>
                {date.format(new Date(post.createdAt))}
                {post.updatedAt !== post.createdAt && <> · {c.edited(date.format(new Date(post.updatedAt)))}</>}
              </>
            }
          />

          {deleting && (
            <ConfirmDialog
              title={c.deletePostTitle}
              text={c.deletePostText(post.title)}
              confirmLabel={c.deleteConfirm}
              cancelLabel={t.admin.workshops.keep}
              busy={busy}
              error={actionError}
              onConfirm={() => run(() => apiRequest("DELETE", `/api/blogposts/${post.id}`), () => navigate("/admin/content"))}
              onClose={() => setDeleting(false)}
            />
          )}
        </>
      )}
    </section>
  );
}
