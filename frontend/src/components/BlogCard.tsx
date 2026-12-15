import { Link } from "react-router";
import type { BlogPost } from "../api/types";
import { useLanguage } from "../i18n/context";
import BlogMeta from "./BlogMeta";
import { localeFor } from "./EventCard";

/** One blog post, linking to its own page. */
export default function BlogCard({ post }: { post: BlogPost }) {
  const { lang } = useLanguage();
  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "long", year: "numeric" });

  return (
    // Links are bold and green site-wide (index.css); font-normal/text-fg keep the card's own text styles
    <Link
      to={`/blog/${post.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-lg border border-line bg-surface-2 font-normal text-fg transition-colors hover:border-accent/60 hover:text-fg"
    >
      <div className="aspect-[3/2] overflow-hidden bg-surface">
        {post.imageUrl ? (
          <img
            src={post.imageUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        ) : (
          // No cover: the same faint logo tile as the workshop cards
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface to-surface-2" aria-hidden>
            <img src="/logo.svg" alt="" className="h-1/3 w-auto opacity-15" />
          </div>
        )}
      </div>
      <div className="min-w-0 flex-1 p-4 pb-6 text-sm text-fg-muted">
        <h3 className="mb-1 line-clamp-3 break-words text-xl text-fg decoration-accent underline-offset-4 group-hover:underline">{post.title}</h3>
        <BlogMeta post={post} date={<time dateTime={post.createdAt}>{date.format(new Date(post.createdAt))}</time>} />
      </div>
    </Link>
  );
}
