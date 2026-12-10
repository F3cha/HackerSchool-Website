import { X } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useLanguage } from "../../i18n/context";

/**
 * Modal for admin forms and confirmations. Native <dialog>: Escape closes it and focus stays inside.
 * Rendered only while open, so its form starts fresh each time.
 */
export default function AdminDialog({
  title,
  onClose,
  children,
  wide = false,
  full = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  /** Nearly page-wide, e.g. to preview a whole page */
  full?: boolean;
}) {
  const { t } = useLanguage();
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    // Restore what was there before, so closing a dialog opened from another one keeps the page locked
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="admin-dialog-title"
      onClose={onClose}
      onCancel={(event) => {
        // Let React state close it, so the dialog never ends up closed while still "open" in state
        event.preventDefault();
        onClose();
      }}
      className={`member-dialog m-auto ${full ? "w-[min(76rem,calc(100%-2rem))]" : wide ? "w-[min(44rem,calc(100%-2rem))]" : "w-[min(30rem,calc(100%-2rem))]"} bg-transparent p-0 text-fg backdrop:bg-black/70 backdrop:backdrop-blur-sm`}
    >
      <div className="relative max-h-[calc(100svh-2rem)] overflow-y-auto rounded-xs border border-line bg-surface p-6 shadow-2xl shadow-black/60 sm:p-8">
        <h2 id="admin-dialog-title" className="pr-10 text-2xl">
          {title}
        </h2>
        <div className="mt-5">{children}</div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.admin.close}
          className="absolute right-4 top-4 rounded-full p-1.5 text-fg-muted transition-colors hover:bg-white/5 hover:text-fg"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>
    </dialog>
  );
}

/** "Are you sure?" for destructive actions. */
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  cancelLabel,
  busy,
  error,
  onConfirm,
  onClose,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  busy: boolean;
  error: string | null;
  onConfirm: () => void;
  onClose: () => void;
}) {
  return (
    <AdminDialog title={title} onClose={onClose}>
      <p className="text-fg-muted">{text}</p>
      {error && (
        <p role="alert" className="mt-4 text-sm text-red-300">
          {error}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
          {cancelLabel}
        </button>
        <button type="button" onClick={onConfirm} disabled={busy} className={DANGER_BUTTON}>
          {confirmLabel}
        </button>
      </div>
    </AdminDialog>
  );
}

export const SECONDARY_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-xs border border-line-strong px-3.5 py-2 text-xs font-bold uppercase tracking-[0.04em] text-fg transition-colors hover:border-fg disabled:opacity-50";

export const DANGER_BUTTON =
  "inline-flex items-center justify-center gap-1.5 rounded-xs border border-red-400/60 px-3.5 py-2 text-xs font-bold uppercase tracking-[0.04em] text-red-300 transition-colors hover:bg-red-400/10 disabled:opacity-50";

const BADGE_TONES = {
  green: "border-accent/50 text-accent",
  amber: "border-amber-400/50 text-amber-300",
  grey: "border-line-strong text-fg-muted",
  red: "border-red-400/50 text-red-300",
};

export function Badge({ tone, children }: { tone: keyof typeof BADGE_TONES; children: ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-xs border px-2 py-0.5 text-[11px] font-bold uppercase tracking-[0.05em] ${BADGE_TONES[tone]}`}>
      {children}
    </span>
  );
}

/** Message for a failed load, with retry. */
export function LoadError({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage();
  return (
    <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xs border border-line bg-surface p-5">
      <p className="text-fg-muted">{t.admin.loadError}</p>
      <button type="button" onClick={onRetry} className={SECONDARY_BUTTON}>
        {t.common.retry}
      </button>
    </div>
  );
}
