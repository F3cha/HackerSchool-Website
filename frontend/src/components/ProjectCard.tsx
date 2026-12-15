import { Github } from "lucide-react";
import { Link } from "react-router";
import type { Project } from "../api/types";
import { useLanguage } from "../i18n/context";
import PersonAvatar from "./PersonAvatar";

const MAX_FACES = 5;

/** One project, linking to its own page: first photo, name, summary and the people working on it. */
export default function ProjectCard({ project }: { project: Project }) {
  const { t } = useLanguage();
  const cover = project.photos[0]?.url;
  const extra = project.members.length - MAX_FACES;

  return (
    // Links are bold and green site-wide (index.css); font-normal/text-fg keep the card's own text styles
    <Link
      to={`/projects/${project.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface-2 font-normal text-fg transition-colors hover:border-accent/60 hover:text-fg"
    >
      <div className="aspect-[3/2] overflow-hidden bg-surface">
        {cover ? (
          <img
            src={cover}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        ) : (
          // No photo: the same faint logo tile as the other cards
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface to-surface-2" aria-hidden>
            <img src="/logo.svg" alt="" className="h-1/3 w-auto opacity-15" />
          </div>
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col p-4 pb-5 text-sm text-fg-muted">
        <h3 className="mb-1 line-clamp-2 break-words text-xl text-fg decoration-accent underline-offset-4 group-hover:underline">{project.title}</h3>
        <p className="line-clamp-3 break-words">{project.summary}</p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-4">
          <span className="flex items-center" aria-label={t.projects.membersCount(project.members.length)}>
            {project.members.slice(0, MAX_FACES).map((member) => (
              <PersonAvatar key={member.id} person={member} className="-ml-1 h-8 w-8 text-[11px] ring-2 ring-surface-2 first:ml-0" />
            ))}
            {extra > 0 && <span className="ml-2 text-xs">+{extra}</span>}
          </span>
          {project.githubUrl && <Github className="h-4 w-4 shrink-0" aria-label="GitHub" />}
        </div>
        <p className="mt-3 flex">
          <span className="rounded-md border border-accent/60 px-1.5 py-px text-xs text-accent">{t.projects.tag}</span>
        </p>
      </div>
    </Link>
  );
}
