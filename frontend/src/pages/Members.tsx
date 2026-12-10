import { RotateCw, Users } from "lucide-react";
import { useState } from "react";
import type { PublicMember } from "../api/types";
import { useApi } from "../api/useApi";
import MemberCard, { MemberCardSkeleton } from "../components/MemberCard";
import MemberDialog from "../components/MemberDialog";
import { useLanguage } from "../i18n/context";

const GRID = "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";

export default function Members() {
  const { t } = useLanguage();
  const { data: members, error, loading, reload } = useApi<PublicMember[]>("/api/members");
  const [openMember, setOpenMember] = useState<PublicMember | null>(null);

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-14">
      <header className="mb-10 max-w-2xl">
        <h1 className="text-4xl sm:text-5xl">{t.members.title}</h1>
        <p className="mt-4 text-lg text-fg-muted">{t.members.intro}</p>
        {members && members.length > 0 && <p className="mt-2 text-sm text-fg-muted">{t.members.count(members.length)}</p>}
      </header>

      {loading && !members && (
        <div className={GRID} aria-busy="true" aria-label={t.members.loading}>
          {Array.from({ length: 8 }, (_, i) => (
            <MemberCardSkeleton key={i} />
          ))}
        </div>
      )}

      {error && (
        <div role="alert" className="flex flex-col items-start gap-4 rounded-xs border border-line bg-surface p-6">
          <p className="text-fg">{t.members.error}</p>
          <button type="button" onClick={reload} className="btn">
            <RotateCw className="h-4 w-4" aria-hidden />
            {t.common.retry}
          </button>
        </div>
      )}

      {members && members.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xs border border-dashed border-line-strong py-16 text-center">
          <Users className="h-10 w-10 text-fg-muted" aria-hidden />
          <p className="text-fg-muted">{t.members.empty}</p>
        </div>
      )}

      {members && members.length > 0 && (
        <ul className={GRID}>
          {members.map((member) => (
            <li key={member.id}>
              <MemberCard member={member} onOpen={() => setOpenMember(member)} />
            </li>
          ))}
        </ul>
      )}

      <MemberDialog member={openMember} onClose={() => setOpenMember(null)} />
    </main>
  );
}
