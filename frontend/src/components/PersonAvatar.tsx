import type { PersonSummary } from "../api/types";
import { initials } from "./MemberCard";

/** A round photo, or initials without one, or "?" for a deleted user. `className` sets the size and text size. */
export default function PersonAvatar({ person, className }: { person: PersonSummary | null; className: string }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-surface font-heading text-accent ${className}`}
      aria-hidden
    >
      {person?.photoUrl ? <img src={person.photoUrl} alt="" className="h-full w-full object-cover" /> : person ? initials(person.name) : "?"}
    </span>
  );
}
