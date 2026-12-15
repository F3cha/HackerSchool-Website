import { FolderGit2 } from "lucide-react";
import { type ReactNode, useRef } from "react";
import { Link } from "react-router";
import type { BlogPost } from "../api/types";
import { useLanguage } from "../i18n/context";
import BlogMeta from "./BlogMeta";
import CoverHero from "./CoverHero";
import Markdown from "./Markdown";
import PersonAvatar from "./PersonAvatar";
import TableOfContents from "./TableOfContents";

/**
 * A whole blog post: the cover fading out behind the header, then the text with its table of contents.
 * Shared by the public page and the admin review, so admins approve exactly what readers get.
 * `top` goes above the title. Fills its container, so the cover can reach the edges of the window.
 */
export default function BlogArticle({ post, heading: Heading, date, top }: { post: BlogPost; heading: "h1" | "h2"; date: ReactNode; top?: ReactNode }) {
  const { t } = useLanguage();
  const contentRef = useRef<HTMLDivElement>(null);
  const author = post.author?.name ?? t.blog.unknownAuthor;

  return (
    <article className="relative">
      {post.imageUrl && <CoverHero src={post.imageUrl} />}

      <div className={`mx-auto max-w-[1200px] px-5 pb-14 ${post.imageUrl ? "pt-40 md:pt-56" : "pt-10"}`}>
        <header className="max-w-[760px]">
          {top}
          <Heading className="break-words text-3xl text-fg sm:text-5xl">{post.title}</Heading>
          <div className="mt-3 text-fg-muted">
            <BlogMeta post={post} date={date} />
          </div>
          {/* Here and not on the cards: a card is already one big link */}
          {post.project && (
            <Link
              to={`/projects/${post.project.id}`}
              className="group mt-5 inline-flex max-w-full items-center gap-3 rounded-lg border border-line bg-page/70 px-4 py-2.5 font-normal text-fg backdrop-blur-sm transition-colors hover:border-accent/60 hover:text-fg"
            >
              <FolderGit2 className="h-5 w-5 shrink-0 text-accent" aria-hidden />
              <span className="min-w-0">
                <span className="block text-[11px] uppercase tracking-[0.05em] text-fg-muted">{t.blog.aboutProject}</span>
                <span className="block truncate font-bold group-hover:text-accent">{post.project.title}</span>
              </span>
            </Link>
          )}
          <div className="mt-6 flex items-center gap-4">
            <PersonAvatar person={post.author} className="h-20 w-20 text-2xl" />
            <p>
              <span className="block text-[11px] uppercase tracking-[0.05em] text-fg-muted">{t.blog.author}</span>
              <span className="text-lg font-bold text-fg">{author}</span>
            </p>
          </div>
        </header>

        <div className="mt-12 lg:grid lg:grid-cols-[minmax(0,760px)_minmax(0,1fr)] lg:gap-16">
          <TableOfContents contentRef={contentRef} content={post.content} />
          <div ref={contentRef} className="min-w-0 text-lg leading-relaxed text-fg">
            <Markdown>{post.content}</Markdown>
          </div>
        </div>
      </div>
    </article>
  );
}
