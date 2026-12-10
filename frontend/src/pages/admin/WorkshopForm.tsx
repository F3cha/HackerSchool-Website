import { Eye, ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { ApiError, apiPost, apiRequest, apiUpload } from "../../api/client";
import type { Activity, ActivityInput } from "../../api/types";
import AdminDialog, { SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { FormError, TextField } from "../../components/AuthForm";
import EventCard from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";
import { WorkshopContent } from "../WorkshopDetail";

// Same limits as the backend (LocalStorageService, spring.servlet.multipart.max-file-size)
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// "2026-12-12T14:00:00" -> "2026-12-12T14:00", the format of <input type="datetime-local">
const toInput = (value: string) => value.slice(0, 16);

/** Create or edit a workshop, with its photo and a preview of how it will look. */
export default function WorkshopForm({ activity, onClose, onSaved }: { activity: Activity | null; onClose: () => void; onSaved: () => void }) {
  const { t } = useLanguage();
  const f = t.admin.workshops.form;
  const [name, setName] = useState(activity?.name ?? "");
  const [description, setDescription] = useState(activity?.description ?? "");
  const [location, setLocation] = useState(activity?.location ?? "");
  const [start, setStart] = useState(activity ? toInput(activity.startingTime) : "");
  const [end, setEnd] = useState(activity ? toInput(activity.endingTime) : "");
  const [deadline, setDeadline] = useState(activity ? toInput(activity.applicationDeadline) : "");
  const [capacity, setCapacity] = useState(activity ? String(activity.capacity) : "20");
  const [price, setPrice] = useState(activity ? String(activity.priceCents / 100) : "0");
  // A newly chosen file, or the existing photo being removed; neither is sent until saving
  const [photo, setPhoto] = useState<File | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once a new workshop is created, so a retry after a failed photo upload updates it instead of creating another
  const [savedId, setSavedId] = useState<number | null>(activity?.id ?? null);

  // Local URL of the chosen file, released when it changes or the form closes
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) return setPhotoUrl(null);
    const url = URL.createObjectURL(photo);
    setPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  const shownPhoto = photoUrl ?? (removePhoto ? null : (activity?.photoUrl ?? null));

  const euros = Number(price.replace(",", "."));
  const validPrice = Number.isFinite(euros) && euros >= 0;
  const canPreview = name.trim() !== "" && start !== "" && end !== "" && deadline !== "";

  // A workshop created here whose photo then failed still has to show up in the list
  const close = savedId !== (activity?.id ?? null) ? onSaved : onClose;

  const choosePhoto = (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) return setError(f.errors.photoType);
    if (file.size > MAX_PHOTO_BYTES) return setError(f.errors.photoSize);
    setError(null);
    setPhoto(file);
    setRemovePhoto(false);
  };

  const clearPhoto = () => {
    setPhoto(null);
    setRemovePhoto(true);
  };

  // What the public pages will show once saved and published
  const previewEvent = (): Activity => {
    const seats = Math.max(1, Number(capacity) || 1);
    return {
      id: activity?.id ?? 0,
      name: name.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      startingTime: start,
      endingTime: end,
      applicationDeadline: deadline,
      capacity: seats,
      // Existing registrations keep their seats
      freeSeats: activity ? seats - (activity.capacity - activity.freeSeats) : seats,
      priceCents: validPrice ? Math.round(euros * 100) : 0,
      status: "PUBLISHED",
      photoUrl: shownPhoto,
    };
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!validPrice) return setError(f.errors.price);
    if ([start, end, deadline].some((value) => new Date(value).getTime() <= Date.now())) return setError(f.errors.past);
    if (end <= start) return setError(f.errors.endBeforeStart);
    if (deadline > start) return setError(f.errors.deadlineAfterStart);

    const input: ActivityInput = {
      name: name.trim(),
      description: description.trim() || null,
      location: location.trim() || null,
      startingTime: start,
      endingTime: end,
      applicationDeadline: deadline,
      capacity: Number(capacity),
      priceCents: Math.round(euros * 100),
    };
    setBusy(true);
    setError(null);

    let id = savedId;
    try {
      const saved = id ? await apiRequest<Activity>("PUT", `/api/activities/${id}`, input) : await apiPost<Activity>("/api/activities", input);
      id = saved.id;
      setSavedId(id);
    } catch (err) {
      // Admins see the backend's own message (e.g. which date is wrong); it's in English
      setError(err instanceof ApiError && err.status === 400 ? err.message : t.admin.actionError);
      return setBusy(false);
    }

    // The photo goes separately, once the workshop exists
    try {
      if (photo) await apiUpload("PUT", `/api/activities/${id}/photo`, "photo", photo);
      else if (removePhoto && activity?.photoUrl) await apiRequest("DELETE", `/api/activities/${id}/photo`);
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? f.errors.photoType : f.errors.photoFailed);
      setBusy(false);
    }
  };

  return (
    <AdminDialog title={activity ? f.editTitle : f.createTitle} onClose={close} wide>
      <form onSubmit={onSubmit} className="space-y-4">
        {!activity && <p className="text-sm text-fg-muted">{f.draftHint}</p>}
        <FormError message={error} />
        <TextField label={f.name} required maxLength={255} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        <PhotoField url={shownPhoto} onChoose={choosePhoto} onRemove={clearPhoto} />
        <div>
          <label htmlFor="workshop-description" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">
            {f.description}
          </label>
          <textarea
            id="workshop-description"
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-xs border border-line-strong bg-page px-3.5 py-2.5 text-fg transition-colors focus:border-accent focus:outline-none focus-visible:outline-none"
          />
        </div>
        <TextField label={f.location} value={location} onChange={(e) => setLocation(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label={f.start} type="datetime-local" required value={start} onChange={(e) => setStart(e.target.value)} />
          <TextField label={f.end} type="datetime-local" required value={end} onChange={(e) => setEnd(e.target.value)} />
          <TextField label={f.deadline} type="datetime-local" required value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label={f.capacity} type="number" required min={1} step={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} />
          <TextField label={f.price} hint={f.priceHint} inputMode="decimal" required value={price} onChange={(e) => setPrice(e.target.value)} />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          <button
            type="button"
            onClick={() => setPreviewing(true)}
            disabled={!canPreview}
            title={canPreview ? undefined : f.previewHint}
            className={SECONDARY_BUTTON}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden />
            {f.preview}
          </button>
          <div className="flex gap-2">
            <button type="button" onClick={close} className={SECONDARY_BUTTON}>
              {t.admin.back}
            </button>
            <button type="submit" disabled={busy} className="btn disabled:opacity-70">
              {busy ? t.admin.saving : savedId ? f.save : f.create}
            </button>
          </div>
        </div>
      </form>

      {previewing && <WorkshopPreview event={previewEvent()} onClose={() => setPreviewing(false)} />}
    </AdminDialog>
  );
}

/** The photo as it is now: a 16:9 frame like the workshop cards, with choose/replace and remove. */
function PhotoField({ url, onChoose, onRemove }: { url: string | null; onChoose: (file: File | undefined) => void; onRemove: () => void }) {
  const { t } = useLanguage();
  const f = t.admin.workshops.form;
  const inputId = useId();
  return (
    <div>
      <p className="mb-1.5 text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{f.photo}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="relative aspect-[16/9] w-48 shrink-0 overflow-hidden rounded-xs border border-line-strong bg-page">
          {url ? (
            <img src={url} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full items-center justify-center" aria-hidden>
              <img src="/logo.svg" alt="" className="h-1/3 w-auto opacity-15" />
            </div>
          )}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {/* The label opens the file picker; the input itself stays hidden but reachable by keyboard */}
            <label htmlFor={inputId} className={`${SECONDARY_BUTTON} cursor-pointer has-[+input:focus-visible]:border-accent`}>
              <ImagePlus className="h-3.5 w-3.5" aria-hidden />
              {url ? f.replacePhoto : f.choosePhoto}
            </label>
            <input
              id={inputId}
              type="file"
              accept={PHOTO_TYPES.join(",")}
              className="sr-only"
              onChange={(e) => {
                onChoose(e.target.files?.[0]);
                // Picking the same file again should still trigger a change
                e.target.value = "";
              }}
            />
            {url && (
              <button type="button" onClick={onRemove} className={SECONDARY_BUTTON}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                {f.removePhoto}
              </button>
            )}
          </div>
          <p className="text-xs text-fg-muted">{f.photoHint}</p>
        </div>
      </div>
    </div>
  );
}

/** How the workshop will look: its card on the workshops list and its own page. Nothing in it is clickable. */
export function WorkshopPreview({ event, onClose }: { event: Activity; onClose: () => void }) {
  const { t } = useLanguage();
  const f = t.admin.workshops.form;
  return (
    <AdminDialog title={f.previewTitle} onClose={onClose} full>
      <p className="text-sm text-fg-muted">{f.previewText}</p>
      <div inert className="mt-6 space-y-10">
        <section>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{f.previewCard}</h3>
          <div className="max-w-sm">
            <EventCard event={event} />
          </div>
        </section>
        <section>
          <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{f.previewPage}</h3>
          <div className="rounded-xs border border-line bg-page p-5 sm:p-8">
            <WorkshopContent event={event} onChange={() => {}} preview />
          </div>
        </section>
      </div>
    </AdminDialog>
  );
}
