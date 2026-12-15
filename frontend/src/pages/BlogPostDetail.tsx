import { ArrowLeft, FileX, Hourglass, PenLine, RotateCw } from "lucide-react";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import type { BlogPost, Page } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import BlogArticle from "../components/BlogArticle";
import BlogCard from "../components/BlogCard";
import { localeFor } from "../components/EventCard";
import ReadingProgress from "../components/ReadingProgress";
import { useLanguage } from "../i18n/context";

const MORE_POSTS = 3;

/** /blog/:id: one post. Pending posts are a 404, except for their author and admins. */
export default function BlogPostDetail() {
  const { id } = useParams();
  // The key starts fresh when going from one post to another, instead of showing the old one while loading
  return <Post key={id} id={Number(id)} />;
}

function Post({ id }: { id: number }) {
  const { t, lang } = useLanguage();
  const { data: post, error, loading, reload } = useApi<BlogPost>(`/api/blogposts/${id}`);
  const { user } = useAuth();
  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "long", year: "numeric" });

  if (post) {
    // The backend lets the author and admins change a post
    const canEdit = !!user && (user.role === "ADMIN" || (user.role !== "CLIENT" && post.author?.id === user.id));
    return (
      <main>
        <ReadingProgress />
        <BlogArticle
          post={post}
          heading="h1"
          date={<time dateTime={post.createdAt}>{date.format(new Date(post.createdAt))}</time>}
          top={
            <>
              {!post.approved && (
                <p className="mb-6 flex items-center gap-2.5 rounded-lg border border-amber-400/40 bg-page/85 px-4 py-3 text-sm text-amber-300">
                  <Hourglass className="h-4 w-4 shrink-0" aria-hidden />
                  {t.blog.pending}
                </p>
              )}
              <div className="mb-2 flex flex-wrap items-center gap-3 text-sm">
                <Link to="/blog" className="inline-flex items-center gap-1.5 font-normal text-fg-muted hover:text-accent">
                  <ArrowLeft className="h-4 w-4" aria-hidden />
                  {t.nav.blog}
                </Link>
                {canEdit && (
                  <Link
                    to={`/blog/${post.id}/edit`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong bg-page/70 px-2.5 py-1 text-xs uppercase tracking-[0.05em] backdrop-blur-sm transition-colors hover:border-accent"
                  >
                    <PenLine className="h-3.5 w-3.5" aria-hidden />
                    {t.profile.myPosts.edit}
                  </Link>
                )}
              </div>
            </>
          }
        />
        <MorePosts currentId={post.id} />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10">
      <Link to="/blog" className="mb-8 inline-flex items-center gap-1.5 text-sm uppercase tracking-[0.05em]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t.blog.back}
      </Link>

      {loading && (
        <div aria-busy="true" aria-label={t.blog.loadingPost}>
          <div className="h-12 w-2/3 animate-pulse rounded-lg bg-surface" />
          <div className="mt-8 h-96 max-w-[760px] animate-pulse rounded-lg bg-surface" />
        </div>
      )}

      {error &&
        (error instanceof ApiError && error.status === 404 ? (
          <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong px-6 py-16 text-center">
            <FileX className="h-10 w-10 text-fg-muted" aria-hidden />
            <h1 className="text-3xl">{t.blog.notFound}</h1>
            <p className="text-fg-muted">{t.blog.notFoundText}</p>
          </div>
        ) : (
          <div role="alert" className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface p-6">
            <p className="text-fg-muted">{t.blog.errorPost}</p>
            <button type="button" onClick={reload} className="btn">
              <RotateCw className="h-4 w-4" aria-hidden />
              {t.common.retry}
            </button>
          </div>
        ))}
    </main>
  );
}

// The latest other posts. An extra: if they don't load, or there are none, the section just isn't there.
function MorePosts({ currentId }: { currentId: number }) {
  const { t } = useLanguage();
  // One more than shown, in case the current post is among them
  const { data } = useApi<Page<BlogPost>>(`/api/blogposts?size=${MORE_POSTS + 1}`);
  const posts = data?.content.filter((post) => post.id !== currentId).slice(0, MORE_POSTS) ?? [];
  if (posts.length === 0) return null;

  return (
    <section aria-labelledby="more-posts" className="mx-auto max-w-[1200px] px-5 pb-14">
      <h2 id="more-posts" className="mb-6 border-t border-line pt-10 text-2xl sm:text-3xl">
        {t.blog.more}
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {posts.map((post) => (
          <li key={post.id}>
            <BlogCard post={post} />
          </li>
        ))}
      </ul>
    </section>
  );
}
