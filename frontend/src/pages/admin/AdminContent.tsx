import { Check, ChevronRight, FileText, FolderGit2, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { apiPost, apiRequest } from "../../api/client";
import type { BlogPost, Project } from "../../api/types";
import { useApi } from "../../api/useApi";
import { Badge, ConfirmDialog, DANGER_BUTTON, LoadError, SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { FormError } from "../../components/AuthForm";
import { localeFor } from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";

const KINDS = [
  { key: "blogposts", icon: FileText },
  { key: "projects", icon: FolderGit2 },
] as const;
type Kind = (typeof KINDS)[number]["key"];

const FILTERS = ["ALL", "PENDING", "APPROVED"] as const;
type Filter = (typeof FILTERS)[number];

// Blog posts and projects in one shape, so one table shows either
type Row = { id: number; title: string; author: string | null; project: string | null; approved: boolean; createdAt: string };

/**
 * /admin/content: every blog post or project (?type=projects), approved or not, with approve and delete.
 * The type is in the URL so a link or a reload keeps it.
 */
export default function AdminContent() {
  const { t, lang } = useLanguage();
  const [params, setParams] = useSearchParams();
  // The editors come back here (to this tab) after saving or cancelling
  const location = useLocation();
  const backHere = { from: location.pathname + location.search };
  const kind: Kind = params.get("type") === "projects" ? "projects" : "blogposts";
  const [filter, setFilter] = useState<Filter>("ALL");

  const posts = useApi<BlogPost[]>("/api/blogposts/all");
  const projects = useApi<Project[]>("/api/projects/all");
  const current = kind === "blogposts" ? posts : projects;
  const rows: Row[] | null =
    kind === "blogposts"
      ? (posts.data?.map((p) => ({ id: p.id, title: p.title, author: p.author?.name ?? null, project: p.project?.title ?? null, approved: p.approved, createdAt: p.createdAt })) ?? null)
      : (projects.data?.map((p) => ({ id: p.id, title: p.title, author: p.createdBy?.name ?? null, project: null, approved: p.approved, createdAt: p.createdAt })) ?? null);
  const shown = rows?.filter((row) => filter === "ALL" || (filter === "APPROVED") === row.approved) ?? [];
  const pendingCount = (list: { approved: boolean }[] | null) => list?.filter((item) => !item.approved).length ?? 0;

  const [busyId, setBusyId] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "short", year: "numeric" });
  const c = t.admin.content;

  const switchKind = (next: Kind) => {
    setParams(next === "blogposts" ? {} : { type: next }, { replace: true });
    setActionError(null);
  };

  const approve = async (row: Row) => {
    setBusyId(row.id);
    setActionError(null);
    try {
      await apiPost(`/api/${kind}/${row.id}/approve`);
      current.reload();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    setActionError(null);
    try {
      await apiRequest("DELETE", `/api/${kind}/${deleting.id}`);
      setDeleting(null);
      current.reload();
      // Deleting a project turns its posts into org news, so their project column changes
      if (kind === "projects") posts.reload();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="admin-content">
      <h2 id="admin-content" className="sr-only">
        {t.admin.nav.content}
      </h2>

      <div className="mb-5 flex flex-wrap items-center gap-4">
        {/* Blog posts or projects */}
        <div role="tablist" aria-label={c.kindLabel} className="flex gap-1 rounded-xs border border-line bg-surface p-1">
          {KINDS.map(({ key, icon: Icon }) => {
            const active = kind === key;
            const pending = pendingCount(key === "blogposts" ? posts.data : projects.data);
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchKind(key)}
                className={`flex items-center gap-2 rounded-xs px-4 py-2 text-sm font-bold uppercase tracking-[0.04em] transition-colors ${
                  active ? "bg-button text-black" : "text-fg-muted hover:text-fg"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden />
                {c.kinds[key]}
                {pending > 0 && (
                  <span
                    className={`rounded-full px-1.5 text-[11px] leading-5 ${active ? "bg-black/20 text-black" : "bg-amber-400/20 text-amber-300"}`}
                    aria-label={c.pendingCount(pending)}
                  >
                    {pending}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Approved or waiting */}
        <div role="group" aria-label={c.status} className="flex flex-wrap gap-1">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              className={`rounded-xs border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.04em] transition-colors ${
                filter === option ? "border-accent bg-accent/10 text-accent" : "border-line-strong text-fg-muted hover:text-fg"
              }`}
            >
              {c.filters[option]}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 sm:ml-auto">
          {rows && <span className="text-sm text-fg-muted">{c.count(shown.length)}</span>}
          <Link to={kind === "blogposts" ? "/blog/new" : "/projects/new"} state={backHere} className="btn">
            <Plus className="h-4 w-4" aria-hidden />
            {kind === "blogposts" ? c.newPost : c.newProject}
          </Link>
        </div>
      </div>

      {actionError && !deleting && (
        <div className="mb-4">
          <FormError message={actionError} />
        </div>
      )}

      {current.error ? (
        <LoadError onRetry={current.reload} />
      ) : !rows ? (
        <div className="h-64 animate-pulse rounded-xs bg-surface" />
      ) : shown.length === 0 ? (
        <p className="rounded-xs border border-dashed border-line-strong p-10 text-center text-fg-muted">{c.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-line bg-surface">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-[0.05em] text-fg-muted">
              <tr>
                <th className="px-4 py-3 font-bold">{c.title}</th>
                <th className="px-4 py-3 font-bold">{kind === "blogposts" ? c.author : c.createdBy}</th>
                {kind === "blogposts" && <th className="px-4 py-3 font-bold">{c.project}</th>}
                <th className="px-4 py-3 font-bold">{c.created}</th>
                <th className="px-4 py-3 font-bold">{c.status}</th>
                <th className="px-4 py-3 text-right font-bold">{t.admin.workshops.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((row) => (
                <tr key={row.id}>
                  <td className="max-w-[320px] px-4 py-3">
                    {kind === "blogposts" ? (
                      // Opens the whole post, to read it before approving
                      <Link to={`/admin/content/blogposts/${row.id}`} className="group flex items-center gap-2 font-bold text-fg hover:text-accent">
                        <span className="truncate">{row.title}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    ) : (
                      <Link to={`/projects/${row.id}`} state={backHere} className="group flex items-center gap-2 font-bold text-fg hover:text-accent">
                        <span className="truncate">{row.title}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    )}
                  </td>
                  <td className="px-4 py-3">{row.author ?? <span className="text-fg-muted">{t.admin.workshops.deletedUser}</span>}</td>
                  {kind === "blogposts" && <td className="px-4 py-3 text-fg-muted">{row.project ?? c.orgNews}</td>}
                  <td className="whitespace-nowrap px-4 py-3">{date.format(new Date(row.createdAt))}</td>
                  <td className="px-4 py-3">
                    <Badge tone={row.approved ? "green" : "amber"}>{row.approved ? c.approved : c.pending}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-2">
                      {!row.approved && (
                        <button type="button" onClick={() => approve(row)} disabled={busyId === row.id} className={SECONDARY_BUTTON}>
                          <Check className="h-3.5 w-3.5" aria-hidden />
                          {t.admin.overview.approve}
                        </button>
                      )}
                      <Link to={`/${kind === "blogposts" ? "blog" : "projects"}/${row.id}/edit`} state={backHere} className={SECONDARY_BUTTON}>
                        <Pencil className="h-3.5 w-3.5" aria-hidden />
                        {c.edit}
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setActionError(null);
                          setDeleting(row);
                        }}
                        className={DANGER_BUTTON}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        {c.delete}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {deleting && (
        <ConfirmDialog
          title={kind === "blogposts" ? c.deletePostTitle : c.deleteProjectTitle}
          text={kind === "blogposts" ? c.deletePostText(deleting.title) : c.deleteProjectText(deleting.title)}
          confirmLabel={c.deleteConfirm}
          cancelLabel={t.admin.workshops.keep}
          busy={busyId === deleting.id}
          error={actionError}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}
