import { AlertCircle, CheckCircle2, Eye, EyeOff, Info } from "lucide-react";
import { useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { useLanguage } from "../i18n/context";

/** Narrow centred card used by the login, sign-up and password pages. */
export function AuthCard({ title, intro, children, footer }: { title: string; intro?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto flex max-w-[1200px] justify-center px-5 py-14 sm:py-20">
      <div className="w-full max-w-md">
        <div className="rounded-xs border border-line bg-surface p-7 shadow-2xl shadow-black/40 sm:p-9">
          <h1 className="text-3xl sm:text-4xl">{title}</h1>
          {intro && <p className="mt-3 text-fg-muted">{intro}</p>}
          <div className="mt-7">{children}</div>
        </div>
        {footer && <div className="mt-6 text-center text-sm text-fg-muted">{footer}</div>}
      </div>
    </main>
  );
}

const INPUT =
  "w-full rounded-xs border border-line-strong bg-page px-3.5 py-2.5 text-fg placeholder:text-fg-muted/60 transition-colors focus:border-accent focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-red-400";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; optionalLabel?: string };

/** Text input; `error` marks it invalid and shows the message under it, in place of the hint. */
export function TextField({ label, hint, error, optionalLabel, id, ...input }: FieldProps & { error?: string | null }) {
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  return (
    <div>
      <Label htmlFor={inputId} label={label} optionalLabel={optionalLabel} />
      <input
        id={inputId}
        className={INPUT}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined}
        {...input}
      />
      {error ? (
        <p id={`${inputId}-error`} role="alert" className="mt-1.5 text-xs text-red-300">
          {error}
        </p>
      ) : (
        hint && <Hint id={`${inputId}-hint`}>{hint}</Hint>
      )}
    </div>
  );
}

/** Password input with a show/hide toggle. */
export function PasswordField({ label, hint, id, ...input }: FieldProps) {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(false);
  const fallbackId = useId();
  const inputId = id ?? fallbackId;
  return (
    <div>
      <Label htmlFor={inputId} label={label} />
      <div className="relative">
        <input
          id={inputId}
          type={visible ? "text" : "password"}
          className={`${INPUT} pr-11`}
          aria-describedby={hint ? `${inputId}-hint` : undefined}
          {...input}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? t.auth.hidePassword : t.auth.showPassword}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-fg-muted transition-colors hover:text-fg"
        >
          {visible ? <EyeOff className="h-4.5 w-4.5" aria-hidden /> : <Eye className="h-4.5 w-4.5" aria-hidden />}
        </button>
      </div>
      {hint && <Hint id={`${inputId}-hint`}>{hint}</Hint>}
    </div>
  );
}

function Label({ htmlFor, label, optionalLabel }: { htmlFor: string; label: string; optionalLabel?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">
      {label}
      {optionalLabel && <span className="ml-1.5 font-normal normal-case tracking-normal">({optionalLabel})</span>}
    </label>
  );
}

function Hint({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} className="mt-1.5 text-xs text-fg-muted">
      {children}
    </p>
  );
}

/** Red box for a failed submit; announced to screen readers. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2.5 rounded-xs border border-red-400/40 bg-red-400/10 px-3.5 py-3 text-sm text-red-200">
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" aria-hidden />
      <p>{message}</p>
    </div>
  );
}

/** Neutral box for information, e.g. "your session expired". */
export function FormNotice({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-xs border border-line-strong bg-white/5 px-3.5 py-3 text-sm text-fg">
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

/** Green box for a finished action. */
export function FormSuccess({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex items-start gap-2.5 rounded-xs border border-accent/40 bg-accent/10 px-3.5 py-3 text-sm text-fg">
      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
      <p>{children}</p>
    </div>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  const { t } = useLanguage();
  return (
    <button type="submit" disabled={busy} aria-busy={busy} className="btn w-full disabled:cursor-wait disabled:opacity-70">
      {busy ? t.auth.working : children}
    </button>
  );
}

export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
