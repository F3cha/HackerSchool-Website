import { Newspaper, PenLine, RotateCw } from "lucide-react";
import { Link } from "react-router";
import type { BlogPost, Page } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import BlogCard from "../components/BlogCard";
import Pager, { usePageParam } from "../components/Pager";
import { useLanguage } from "../i18n/context";

const LIST = "grid gap-4 sm:grid-cols-2 lg:grid-cols-3";
const PAGE_SIZE = 9;

/** /blog: approved posts, newest first. The page is in the URL (?page=2), so back and reload keep it. */
export default function Blog() {
  const { t } = useLanguage();
  const { user } = useAuth();
  // Any member can write; clients and visitors only read
  const canWrite = !!user && user.role !== "CLIENT";
  const page = usePageParam();
  const { data, error, loading, reload } = useApi<Page<BlogPost>>(`/api/blogposts?page=${page - 1}&size=${PAGE_SIZE}`);

  const posts = data?.content;

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-14" aria-busy={loading}>
      <header className="mb-10 border-b border-line pb-10">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-4xl sm:text-5xl">{t.nav.blog}</h1>
          {canWrite && (
            <Link to="/blog/new" className="btn rounded-lg">
              <PenLine className="h-4 w-4" aria-hidden />
              {t.blog.write}
            </Link>
          )}
        </div>
        <p className="mt-4 max-w-2xl text-lg text-fg-muted">{t.blog.intro}</p>
      </header>

      {loading && !data && (
        <ul className={LIST} aria-label={t.blog.loading}>
          {Array.from({ length: 3 }, (_, i) => (
            <li key={i} className="h-96 animate-pulse rounded-lg bg-surface" />
          ))}
        </ul>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface p-6">
          <p className="text-fg-muted">{t.blog.error}</p>
          <button type="button" onClick={reload} className="btn">
            <RotateCw className="h-4 w-4" aria-hidden />
            {t.common.retry}
          </button>
        </div>
      )}

      {posts && posts.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong bg-page/60 px-6 py-12 text-center">
          <Newspaper className="h-9 w-9 text-fg-muted" aria-hidden />
          <p className="text-fg-muted">{t.blog.empty}</p>
          {page > 1 && <Link to="/blog">{t.blog.back}</Link>}
        </div>
      )}

      {posts && posts.length > 0 && (
        <ul className={LIST}>
          {posts.map((post) => (
            <li key={post.id}>
              <BlogCard post={post} />
            </li>
          ))}
        </ul>
      )}

      {data && data.content.length > 0 && <Pager path="/blog" page={page} totalPages={data.totalPages} />}
    </main>
  );
}
