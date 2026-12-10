import type { PublicMember } from "../api/types";

// "Gonçalo Martins" -> "GM"
export function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

/**
 * One member: photo (or initials), name, job title (set by an admin; hidden when empty) and bio. The whole card opens the member;
 * the name is the real button and stretches over the card (a heading can't sit inside a button).
 */
export default function MemberCard({ member, onOpen }: { member: PublicMember; onOpen: () => void }) {
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-xs border border-line bg-surface transition-colors hover:border-accent/60 focus-within:border-accent">
      <div className="relative aspect-square overflow-hidden bg-surface-2">
        {member.photoUrl ? (
          <img
            src={member.photoUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center" aria-hidden>
            <span className="font-heading text-6xl text-accent/80 transition-transform duration-500 ease-out group-hover:scale-105">
              {initials(member.name)}
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-5">
        <div>
          <h2 className="text-xl text-fg">
            <button
              type="button"
              onClick={onOpen}
              aria-haspopup="dialog"
              className="text-left after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
            >
              {member.name}
            </button>
          </h2>
          {member.jobTitle && <p className="mt-1 text-xs font-bold uppercase tracking-[0.08em] text-accent">{member.jobTitle}</p>}
        </div>
        {member.bio && <p className="line-clamp-4 text-sm text-fg-muted">{member.bio}</p>}
      </div>
    </article>
  );
}

/** Grey placeholder with the card's shape, shown while members load. */
export function MemberCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xs border border-line bg-surface" aria-hidden>
      <div className="aspect-square animate-pulse bg-surface-2" />
      <div className="space-y-3 p-5">
        <div className="h-3 w-16 animate-pulse rounded-xs bg-line" />
        <div className="h-5 w-3/4 animate-pulse rounded-xs bg-line" />
        <div className="h-3 w-full animate-pulse rounded-xs bg-line" />
      </div>
    </div>
  );
}
