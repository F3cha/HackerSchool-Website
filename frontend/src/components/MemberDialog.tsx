import { X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { PublicMember } from "../api/types";
import { useLanguage } from "../i18n/context";
import { initials } from "./MemberCard";

/**
 * A member card opened up: big photo, name, job title and the full bio.
 * Native <dialog>: Escape closes it, focus stays inside and goes back to the card afterwards.
 */
export default function MemberDialog({ member, onClose }: { member: PublicMember | null; onClose: () => void }) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (member && !dialog.open) dialog.showModal();
    if (!member && dialog.open) dialog.close();
    // Keep the page behind still while it's open
    document.body.style.overflow = member ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [member]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="member-dialog-name"
      onClose={onClose}
      // A click on the dialog element itself (not its contents) is a click on the backdrop
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className="member-dialog m-auto w-[min(56rem,calc(100%-2rem))] overflow-visible bg-transparent p-0 text-fg backdrop:bg-black/70 backdrop:backdrop-blur-sm"
    >
      {member && (
        <article className="relative grid max-h-[calc(100svh-2rem)] overflow-y-auto rounded-xs border border-line bg-surface shadow-2xl shadow-black/60 sm:grid-cols-[2fr_3fr]">
          <div className="aspect-square bg-surface-2 sm:aspect-auto sm:min-h-full">
            {member.photoUrl ? (
              <img src={member.photoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full min-h-56 w-full items-center justify-center" aria-hidden>
                <span className="font-heading text-8xl text-accent/80">{initials(member.name)}</span>
              </div>
            )}
          </div>

          <div className="p-7 sm:p-9">
            <h2 id="member-dialog-name" className="pr-10 text-3xl text-fg sm:text-4xl">
              {member.name}
            </h2>
            {member.jobTitle && <p className="mt-2 text-sm font-bold uppercase tracking-[0.08em] text-accent">{member.jobTitle}</p>}
            <div className="mt-6 border-t border-dotted border-line-strong pt-6">
              {member.bio ? (
                <p className="whitespace-pre-line text-fg-muted">{member.bio}</p>
              ) : (
                <p className="italic text-fg-muted">{t.members.noBio}</p>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.members.close}
            className="absolute right-3 top-3 rounded-full bg-black/40 p-2 text-white backdrop-blur-sm transition-colors hover:bg-black/70"
          >
            <X className="h-5 w-5" aria-hidden />
          </button>
        </article>
      )}
    </dialog>
  );
}
