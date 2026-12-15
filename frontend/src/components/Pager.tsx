import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { Link, useSearchParams } from "react-router";
import { useLanguage } from "../i18n/context";

/** The current page from ?page=2 (1 when missing or invalid), scrolling to the top when it changes. */
export function usePageParam() {
  const [params] = useSearchParams();
  const page = Math.max(1, Math.floor(Number(params.get("page"))) || 1);
  // App only scrolls up when the path changes, and paging just changes the query
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [page]);
  return page;
}

/** Newer / page x of y / older links for a list at `path`. Nothing when everything fits on one page. */
export default function Pager({ path, page, totalPages }: { path: string; page: number; totalPages: number }) {
  const { t } = useLanguage();
  if (totalPages <= 1) return null;

  return (
    <nav aria-label={t.blog.pages} className="mt-10 grid grid-cols-[1fr_auto_1fr] items-center gap-4 text-sm">
      <span>
        {page > 1 && (
          <Link to={page === 2 ? path : `${path}?page=${page - 1}`} className="inline-flex items-center gap-1.5 uppercase tracking-[0.05em]">
            <ChevronLeft className="h-4 w-4" aria-hidden />
            {t.blog.newer}
          </Link>
        )}
      </span>
      <span className="text-fg-muted">{t.blog.pageOf(page, totalPages)}</span>
      <span className="text-right">
        {page < totalPages && (
          <Link to={`${path}?page=${page + 1}`} className="inline-flex items-center gap-1.5 uppercase tracking-[0.05em]">
            {t.blog.older}
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </span>
    </nav>
  );
}
