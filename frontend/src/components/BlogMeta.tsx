import type { ReactNode } from "react";
import type { BlogPost } from "../api/types";
import { useLanguage } from "../i18n/context";

const WORDS_PER_MINUTE = 200;

/** Date, reading time, author and whether it is a project's post or a general one: the lines under a post's title, on cards and on the post itself. */
export default function BlogMeta({ post, date }: { post: BlogPost; date: ReactNode }) {
  const { t } = useLanguage();
  const minutes = Math.max(1, Math.round(post.content.trim().split(/\s+/).length / WORDS_PER_MINUTE));

  return (
    <>
      <p>
        {date}
        <span className="px-2 text-accent" aria-hidden>
          ·
        </span>
        <span title={t.blog.readingTime}>{t.blog.minutes(minutes)}</span>
      </p>
      <p>{post.author?.name ?? t.blog.unknownAuthor}</p>
      <p className="mt-2 flex">
        <span className="truncate rounded-md border border-accent/60 px-1.5 py-px text-xs text-accent">{post.project ? t.blog.projectPost : t.blog.blogPost}</span>
      </p>
    </>
  );
}
