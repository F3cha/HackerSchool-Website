import { ArrowLeft, FolderX, Github, Hourglass, PenLine, RotateCw } from "lucide-react";
import { useRef } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import type { BlogPost, Page, Project } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import BlogCard from "../components/BlogCard";
import CoverHero from "../components/CoverHero";
import Markdown from "../components/Markdown";
import PersonAvatar from "../components/PersonAvatar";
import ReadingProgress from "../components/ReadingProgress";
import TableOfContents from "../components/TableOfContents";
import { useReturnTo } from "../components/returnTo";
import { useLanguage } from "../i18n/context";

const POSTS = 6;

/** /projects/:id: one project. Pending projects are a 404, except for their creator, members and admins. */
export default function ProjectDetail() {
  const { id } = useParams();
  // The key starts fresh when going from one project to another, instead of showing the old one while loading
  return <ProjectPage key={id} id={Number(id)} />;
}

function ProjectPage({ id }: { id: number }) {
  const { t } = useLanguage();
  const { data: project, error, loading, reload } = useApi<Project>(`/api/projects/${id}`);

  if (project) {
    return (
      <main>
        <ReadingProgress />
        <ProjectArticle project={project} />
        <ProjectPosts projectId={project.id} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10">
      <Link to="/projects" className="mb-8 inline-flex items-center gap-1.5 text-sm uppercase tracking-[0.05em]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t.projects.back}
      </Link>

      {loading && (
        <div aria-busy="true" aria-label={t.projects.loadingProject}>
          <div className="h-12 w-2/3 animate-pulse rounded-lg bg-surface" />
          <div className="mt-8 h-96 max-w-[760px] animate-pulse rounded-lg bg-surface" />
        </div>
      )}

      {error &&
        (error instanceof ApiError && error.status === 404 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong px-6 py-16 text-center">
            <FolderX className="h-10 w-10 text-fg-muted" aria-hidden />
            <h1 className="text-3xl">{t.projects.notFound}</h1>
            <p className="text-fg-muted">{t.projects.notFoundText}</p>
          </div>
        ) : (
          <div role="alert" className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface p-6">
            <p className="text-fg-muted">{t.projects.errorProject}</p>
            <button type="button" onClick={reload} className="btn">
              <RotateCw className="h-4 w-4" aria-hidden />
              {t.common.retry}
            </button>
          </div>
        ))}
    </main>
  );
}

function ProjectArticle({ project }: { project: Project }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  // Opened from the admin console: the back link goes there, and so does an edit started here
  const returnTo = useReturnTo();
  const contentRef = useRef<HTMLDivElement>(null);
  const cover = project.photos[0]?.url;

  return (
    <article className="relative">
      {cover && <CoverHero src={cover} />}

      <div className={`mx-auto max-w-[1200px] px-5 pb-14 ${cover ? "pt-40 md:pt-56" : "pt-10"}`}>
        <header className="max-w-[760px]">
          {!project.approved && (
            <p className="mb-6 flex items-center gap-2.5 rounded-lg border border-amber-400/40 bg-page/85 px-4 py-3 text-sm text-amber-300">
              <Hourglass className="h-4 w-4 shrink-0" aria-hidden />
              {t.projects.pending}
            </p>
          )}
          <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
            <Link to={returnTo ?? "/projects"} className="inline-flex items-center gap-1.5 font-normal text-fg-muted hover:text-accent">
              <ArrowLeft className="h-4 w-4" aria-hidden />
              {returnTo ? t.admin.title : t.nav.projects}
            </Link>
            {/* Only admins change projects */}
            {user?.role === "ADMIN" && (
              <Link
                to={`/projects/${project.id}/edit`}
                state={returnTo ? { from: returnTo } : undefined}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-page/70 px-2.5 py-1 text-xs uppercase tracking-[0.05em] backdrop-blur-sm transition-colors hover:border-accent"
              >
                <PenLine className="h-3.5 w-3.5" aria-hidden />
                {t.projects.edit}
              </Link>
            )}
          </div>
          <h1 className="break-words text-3xl text-fg sm:text-5xl">{project.title}</h1>
          <p className="mt-4 text-xl text-fg-muted">{project.summary}</p>
          <p className="mt-4 flex">
            <span className="rounded-md border border-accent/60 px-1.5 py-px text-xs text-accent">{t.projects.tag}</span>
          </p>

          {project.members.length > 0 && (
            <div className="mt-6">
              <p className="mb-3 text-[11px] uppercase tracking-[0.05em] text-fg-muted">{t.projects.team}</p>
              <ul className="flex flex-wrap gap-x-6 gap-y-3">
                {project.members.map((member) => (
                  <li key={member.id} className="flex items-center gap-3">
                    <PersonAvatar person={member} className="h-12 w-12 text-base" />
                    <span className="font-bold text-fg">{member.name}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {project.githubUrl && (
            <a href={project.githubUrl} target="_blank" rel="noreferrer" className="btn mt-8">
              <Github className="h-4 w-4" aria-hidden />
              {t.projects.github}
            </a>
          )}
        </header>

        <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,760px)_minmax(0,1fr)] lg:gap-16">
          <TableOfContents contentRef={contentRef} content={project.description} />
          <div ref={contentRef} className="min-w-0 text-lg leading-relaxed text-fg">
            <Markdown>{project.description}</Markdown>
          </div>
        </div>

        {project.photos.length > 0 && (
          <section aria-labelledby="project-photos" className="mt-14">
            <h2 id="project-photos" className="mb-6 text-2xl sm:text-3xl">
              {t.projects.photos}
            </h2>
            <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {project.photos.map((photo, i) => (
                <li key={photo.id}>
                  {/* Full size in a new tab */}
                  <a href={photo.url} target="_blank" rel="noreferrer" aria-label={t.projects.photo(i + 1, project.photos.length)} className="group block overflow-hidden rounded-lg border border-line">
                    <img src={photo.url} alt="" loading="lazy" decoding="async" className="aspect-[4/3] w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105" />
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}

// The project's latest posts. An extra: if they don't load, or there are none, the section just isn't there.
function ProjectPosts({ projectId }: { projectId: number }) {
  const { t } = useLanguage();
  const { data } = useApi<Page<BlogPost>>(`/api/blogposts?projectId=${projectId}&size=${POSTS}`);
  if (!data || data.content.length === 0) return null;

  return (
    <section aria-labelledby="project-posts" className="mx-auto max-w-[1200px] px-5 pb-14">
      <h2 id="project-posts" className="mb-6 border-t border-line pt-10 text-2xl sm:text-3xl">
        {t.projects.posts}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {data.content.map((post) => (
          <li key={post.id}>
            <BlogCard post={post} />
          </li>
        ))}
      </ul>
    </section>
  );
}
