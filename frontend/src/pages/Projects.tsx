import { FolderGit2, Plus, RotateCw } from "lucide-react";
import { Link } from "react-router";
import type { Page, Project } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import Pager, { usePageParam } from "../components/Pager";
import ProjectCard from "../components/ProjectCard";
import { useLanguage } from "../i18n/context";

const LIST = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
const PAGE_SIZE = 9;

/** /projects: approved projects, newest first, paged like the blog (?page=2). */
export default function Projects() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const page = usePageParam();
  const { data, error, loading, reload } = useApi<Page<Project>>(`/api/projects?page=${page - 1}&size=${PAGE_SIZE}`);
  const projects = data?.content;

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-14" aria-busy={loading}>
      <header className="mb-10 max-w-2xl border-b border-line pb-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl sm:text-5xl">{t.nav.projects}</h1>
          {/* Only admins create projects */}
          {user?.role === "ADMIN" && (
            <Link to="/projects/new" className="btn rounded-lg">
              <Plus className="h-4 w-4" aria-hidden />
              {t.projects.new}
            </Link>
          )}
        </div>
        <p className="mt-4 text-lg text-fg-muted">{t.projects.intro}</p>
      </header>

      {loading && !data && (
        <ul className={LIST} aria-label={t.projects.loading}>
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="h-96 animate-pulse rounded-lg bg-surface" />
          ))}
        </ul>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface p-6">
          <p className="text-fg-muted">{t.projects.error}</p>
          <button type="button" onClick={reload} className="btn">
            <RotateCw className="h-4 w-4" aria-hidden />
            {t.common.retry}
          </button>
        </div>
      )}

      {projects && projects.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong bg-page/60 px-6 py-12 text-center">
          <FolderGit2 className="h-9 w-9 text-fg-muted" aria-hidden />
          <p className="text-fg-muted">{t.projects.empty}</p>
        </div>
      )}

      {projects && projects.length > 0 && (
        <ul className={LIST}>
          {projects.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      )}

      {data && data.content.length > 0 && <Pager path="/projects" page={page} totalPages={data.totalPages} />}
    </main>
  );
}
