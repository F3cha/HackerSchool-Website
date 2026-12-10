import { Check, Copy, Download } from "lucide-react";
import { useState } from "react";
import type { Participation, User } from "../../api/types";
import AdminDialog, { SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { localeFor } from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";

const STATUSES = ["CONFIRMED", "PENDING_PAYMENT", "CANCELLED"] as const;
const COLUMNS = ["name", "email", "phone", "role", "status", "registeredAt", "confirmedAt"] as const;
type Column = (typeof COLUMNS)[number];
type Format = "csv" | "emails";

// "2026-12-10T21:30:00.123" -> "2026-12-10 21:30": sorts as text and spreadsheets read it as a date
const plainDate = (value: string | null) => (value ? value.slice(0, 16).replace("T", " ") : "");

/**
 * Spreadsheet cell: quoted when needed, and a leading = + - @ is neutralised so a name like "=HYPERLINK(…)"
 * stays text instead of running as a formula when the file is opened.
 */
function csvCell(value: string) {
  // A phone number like "+351 912 345 678" is only digits and can't run anything, so it's left as is
  const phone = /^\+[\d\s()-]+$/.test(value);
  const safe = !phone && /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",;\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

// "Intro to Arduino!" -> "intro-to-arduino"
const slug = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "workshop";

function download(content: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

/** Pick who and which columns, then download a spreadsheet (CSV) or a plain list of emails. */
export default function ExportParticipantsDialog({
  workshopName,
  participations,
  users,
  onClose,
}: {
  workshopName: string;
  participations: Participation[];
  users: User[];
  onClose: () => void;
}) {
  const { t, lang } = useLanguage();
  const e = t.admin.workshops.export;
  const [statuses, setStatuses] = useState<Set<string>>(new Set(["CONFIRMED", "PENDING_PAYMENT"]));
  const [columns, setColumns] = useState<Set<Column>>(new Set(["name", "email", "phone", "status"]));
  const [format, setFormat] = useState<Format>("csv");
  const [copied, setCopied] = useState(false);

  const byId = new Map(users.map((user) => [user.id, user]));
  const collator = new Intl.Collator(localeFor(lang), { sensitivity: "base" });
  const rows = participations
    .filter((participation) => statuses.has(participation.status))
    .map((participation) => ({ participation, user: byId.get(participation.userId) }))
    .sort((a, b) => collator.compare(a.user?.name ?? "￿", b.user?.name ?? "￿"));
  const emails = rows.flatMap(({ user }) => (user ? [user.email] : []));

  const toggle = <T,>(set: Set<T>, value: T, update: (next: Set<T>) => void) => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    update(next);
  };

  const cellFor = (column: Column, { participation, user }: (typeof rows)[number]) => {
    switch (column) {
      case "name":
        return user?.name ?? t.admin.workshops.deletedUser;
      case "email":
        return user?.email ?? "";
      case "phone":
        return user?.phoneNumber ?? "";
      case "role":
        return user ? t.admin.roles[user.role] : "";
      case "status":
        return t.admin.workshops.participantStatuses[participation.status];
      case "registeredAt":
        return plainDate(participation.createdAt);
      case "confirmedAt":
        return plainDate(participation.confirmedAt);
    }
  };

  const exportFile = () => {
    const name = slug(workshopName);
    if (format === "emails") return download(emails.join("\n") + "\n", `${name}-emails.txt`, "text/plain;charset=utf-8");
    const chosen = COLUMNS.filter((column) => columns.has(column));
    const lines = [chosen.map((column) => csvCell(e.columns[column])), ...rows.map((row) => chosen.map((column) => csvCell(cellFor(column, row))))];
    // The BOM makes Excel read accents (ç, ã) correctly
    download("﻿" + lines.map((line) => line.join(",")).join("\r\n") + "\r\n", `${name}-participants.csv`, "text/csv;charset=utf-8");
  };

  const copyEmails = async () => {
    await navigator.clipboard.writeText(emails.join(", "));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const canExport = rows.length > 0 && (format === "emails" ? emails.length > 0 : columns.size > 0);
  const legend = "mb-2 text-xs font-bold uppercase tracking-[0.05em] text-fg-muted";
  const option = "flex cursor-pointer items-center gap-2.5 py-1 text-sm text-fg";
  const box = "h-4 w-4 accent-[var(--color-accent)]";

  return (
    <AdminDialog title={e.title} onClose={onClose} wide>
      <div className="space-y-6">
        <fieldset>
          <legend className={legend}>{e.who}</legend>
          <div className="flex flex-wrap gap-x-6">
            {STATUSES.map((status) => (
              <label key={status} className={option}>
                <input type="checkbox" className={box} checked={statuses.has(status)} onChange={() => toggle(statuses, status, setStatuses)} />
                {t.admin.workshops.participantStatuses[status]}
                <span className="text-fg-muted">({participations.filter((p) => p.status === status).length})</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className={legend}>{e.format}</legend>
          <div className="flex flex-wrap gap-x-6">
            {(["csv", "emails"] as const).map((value) => (
              <label key={value} className={option}>
                <input type="radio" name="export-format" className={box} checked={format === value} onChange={() => setFormat(value)} />
                {e.formats[value]}
              </label>
            ))}
          </div>
        </fieldset>

        {format === "csv" && (
          <fieldset>
            <legend className={legend}>{e.columnsLabel}</legend>
            <div className="grid gap-x-6 sm:grid-cols-2">
              {COLUMNS.map((column) => (
                <label key={column} className={option}>
                  <input type="checkbox" className={box} checked={columns.has(column)} onChange={() => toggle(columns, column, setColumns)} />
                  {e.columns[column]}
                </label>
              ))}
            </div>
          </fieldset>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-sm text-fg-muted">{e.count(rows.length)}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={copyEmails} disabled={emails.length === 0} className={SECONDARY_BUTTON}>
              {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
              {copied ? e.copied : e.copyEmails}
            </button>
            <button type="button" onClick={exportFile} disabled={!canExport} className="btn disabled:opacity-60">
              <Download className="h-4 w-4" aria-hidden />
              {e.download}
            </button>
          </div>
        </div>
      </div>
    </AdminDialog>
  );
}
