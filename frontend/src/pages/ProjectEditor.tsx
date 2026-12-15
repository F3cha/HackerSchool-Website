import { ArrowLeft, ImagePlus, Search, Undo2, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { ApiError, apiPost, apiRequest, apiUpload } from "../api/client";
import type { Project, PublicMember } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import { LoadError } from "../components/admin/AdminDialog";
import { FormError, TextField } from "../components/AuthForm";
import MarkdownField, { FIELD_BOX, FIELD_LABEL } from "../components/MarkdownField";
import PersonAvatar from "../components/PersonAvatar";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../components/useMarkdownImages";
import { useReturnTo } from "../components/returnTo";
import { useLanguage } from "../i18n/context";

// Same rule as the backend (ProjectRequest); written for the browser's `pattern`, which is always anchored
const GITHUB_PATTERN = String.raw`https://github\.com/[\w.\-]+/[\w.\-]+/?`;
const SUMMARY_MAX = 500;
const BUTTON =
  "inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-bold uppercase tracking-[0.04em] text-fg transition-colors hover:border-accent hover:text-accent";

/**
 * /projects/new and /projects/:id/edit, for admins only (the backend refuses everyone else).
 * Like the post editor; a project also has a summary, a GitHub link, its team and a photo gallery.
 */
export default function ProjectEditor() {
  const { user } = useAuth();
  const location = useLocation();
  const { id } = useParams();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== "ADMIN") return <Navigate to={id ? `/projects/${id}` : "/projects"} replace />;
  return id ? <EditExisting key={id} id={Number(id)} /> : <Editor project={null} userId={user.id} />;
}

function EditExisting({ id }: { id: number }) {
  const { user } = useAuth();
  const { data: project, error, reload } = useApi<Project>(`/api/projects/${id}`);
  if (error) {
    return (
      <main className="mx-auto max-w-[900px] px-5 py-10">
        <LoadError onRetry={reload} />
      </main>
    );
  }
  if (!project) return <main className="mx-auto h-[60vh] max-w-[900px] animate-pulse px-5 py-10" />;
  return <Editor project={project} userId={user!.id} />;
}

type NewPhoto = { key: number; file: File; url: string };

function Editor({ project, userId }: { project: Project | null; userId: number }) {
  const { t } = useLanguage();
  const e = t.projects.editor;
  const navigate = useNavigate();
  // Opened from the admin console: back and done go there
  const returnTo = useReturnTo();

  const [title, setTitle] = useState(project?.title ?? "");
  const [summary, setSummary] = useState(project?.summary ?? "");
  const [githubUrl, setGithubUrl] = useState(project?.githubUrl ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  // The creator is always on the team (the backend adds them back anyway)
  const creatorId = project?.createdBy?.id ?? userId;
  const [memberIds, setMemberIds] = useState<Set<number>>(() => new Set([creatorId, ...(project?.members.map((m) => m.id) ?? [])]));
  // Photo changes wait for saving: existing photos to remove, and new files to upload in order
  const [removedPhotos, setRemovedPhotos] = useState<Set<number>>(new Set());
  const [newPhotos, setNewPhotos] = useState<NewPhoto[]>([]);
  const [previewing, setPreviewing] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the project exists, so a retry after a failed photo upload doesn't create a second one
  const [savedId, setSavedId] = useState<number | null>(project?.id ?? null);

  // Release the local previews when the page closes (the ref always holds the latest list)
  const [photoKey, setPhotoKey] = useState(0);
  const latestPhotos = useRef(newPhotos);
  latestPhotos.current = newPhotos;
  useEffect(() => () => latestPhotos.current.forEach((p) => URL.revokeObjectURL(p.url)), []);

  const addPhotos = (files: File[]) => {
    const accepted: NewPhoto[] = [];
    setError(null);
    files.forEach((file, i) => {
      if (!IMAGE_TYPES.includes(file.type)) setError(e.errors.photoType);
      else if (file.size > MAX_IMAGE_BYTES) setError(e.errors.photoSize);
      else accepted.push({ key: photoKey + i, file, url: URL.createObjectURL(file) });
    });
    setPhotoKey((k) => k + files.length);
    setNewPhotos((photos) => [...photos, ...accepted]);
  };
  const dropNewPhoto = (key: number) =>
    setNewPhotos((photos) => {
      photos.filter((p) => p.key === key).forEach((p) => URL.revokeObjectURL(p.url));
      return photos.filter((p) => p.key !== key);
    });

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // The textarea is hidden while previewing, so the browser can't point at it: check here
    if (!description.trim()) {
      setPreviewing(false);
      return setError(e.errors.noDescription);
    }
    setBusy(true);
    setError(null);

    const input = { title: title.trim(), summary: summary.trim(), description, githubUrl: githubUrl.trim() || null, memberIds: [...memberIds] };
    let id = savedId;
    try {
      const saved = id ? await apiRequest<Project>("PUT", `/api/projects/${id}`, input) : await apiPost<Project>("/api/projects", input);
      id = saved.id;
      setSavedId(id);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 403 ? e.errors.notAllowed : e.errors.saveFailed);
      return setBusy(false);
    }

    // Photos go one by one once the project exists; each one done is dropped from the list, so a retry skips it
    try {
      for (const photoId of removedPhotos) {
        await apiRequest("DELETE", `/api/projects/${id}/photos/${photoId}`);
        setRemovedPhotos((ids) => new Set([...ids].filter((x) => x !== photoId)));
      }
      for (const photo of newPhotos) {
        await apiUpload("POST", `/api/projects/${id}/photos`, "photo", photo.file);
        dropNewPhoto(photo.key);
      }
      navigate(returnTo ?? `/projects/${id}`);
    } catch {
      setError(e.errors.photosFailed);
      setBusy(false);
    }
  };

  const back = returnTo ?? (project ? `/projects/${project.id}` : "/projects");
  return (
    <main className="mx-auto max-w-[900px] px-5 py-10">
      <Link to={back} className="mb-8 inline-flex items-center gap-1.5 text-sm uppercase tracking-[0.05em]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {returnTo ? t.admin.content.backToConsole : project ? e.backToProject : t.projects.back}
      </Link>
      <h1 className="text-4xl sm:text-5xl">{project ? e.editTitle : e.title}</h1>
      <p className="mt-3 text-fg-muted">{e.intro}</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-6">
        <FormError message={error} />
        <TextField label={e.projectTitle} required maxLength={255} autoFocus value={title} onChange={(ev) => setTitle(ev.target.value)} />

        <div>
          <label htmlFor="project-summary" className={FIELD_LABEL}>
            {e.summary}
          </label>
          <textarea
            id="project-summary"
            required
            rows={2}
            maxLength={SUMMARY_MAX}
            value={summary}
            onChange={(ev) => setSummary(ev.target.value)}
            aria-describedby="project-summary-hint"
            className={FIELD_BOX}
          />
          <p id="project-summary-hint" className="mt-1.5 flex justify-between gap-4 text-xs text-fg-muted">
            <span>{e.summaryHint}</span>
            <span aria-hidden>
              {summary.length}/{SUMMARY_MAX}
            </span>
          </p>
        </div>

        <TextField
          label={e.github}
          optionalLabel={t.auth.optional}
          type="url"
          pattern={GITHUB_PATTERN}
          title={e.githubHint}
          placeholder="https://github.com/owner/repo"
          maxLength={255}
          value={githubUrl}
          onChange={(ev) => setGithubUrl(ev.target.value)}
          hint={e.githubHint}
        />

        <TeamPicker selected={memberIds} creatorId={creatorId} onChange={setMemberIds} />

        <PhotosField
          existing={project?.photos ?? []}
          removed={removedPhotos}
          added={newPhotos}
          onAdd={addPhotos}
          onRemoveExisting={(id) => setRemovedPhotos((ids) => new Set(ids).add(id))}
          onRestoreExisting={(id) => setRemovedPhotos((ids) => new Set([...ids].filter((x) => x !== id)))}
          onRemoveAdded={dropNewPhoto}
        />

        <MarkdownField
          id="project-description"
          label={e.description}
          value={description}
          setValue={setDescription}
          placeholder={e.placeholder}
          previewing={previewing}
          onPreviewingChange={setPreviewing}
          onUploadingChange={setUploading}
        />

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
          <Link to={back} className="px-3 py-2 text-sm uppercase tracking-[0.05em]">
            {t.blog.editor.cancel}
          </Link>
          {/* Saving mid-upload would keep the placeholder instead of the image */}
          <button type="submit" disabled={busy || uploading} aria-busy={busy} className="btn disabled:cursor-wait disabled:opacity-70">
            {uploading ? t.blog.editor.uploadingImages : busy ? t.admin.saving : project ? e.save : t.blog.editor.publish}
          </button>
        </div>
      </form>
    </main>
  );
}

/** Pick the team from every member, with a search; the creator can't be taken off. */
function TeamPicker({ selected, creatorId, onChange }: { selected: Set<number>; creatorId: number; onChange: (ids: Set<number>) => void }) {
  const { t } = useLanguage();
  const e = t.projects.editor;
  const { data: members, error, reload } = useApi<PublicMember[]>("/api/members");
  const [query, setQuery] = useState("");
  const searchId = useId();

  const shown = useMemo(() => {
    const q = query.trim().toLocaleLowerCase();
    // Chosen ones first, then alphabetical as the API gives them
    const list = (members ?? []).filter((m) => !q || m.name.toLocaleLowerCase().includes(q));
    return [...list.filter((m) => selected.has(m.id)), ...list.filter((m) => !selected.has(m.id))];
    // `selected` is left out on purpose: re-sorting on every tick would make rows jump while clicking
  }, [members, query]);

  const toggle = (id: number) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange(next);
  };

  return (
    <fieldset>
      <legend className={FIELD_LABEL}>
        {e.team} <span className="font-normal normal-case tracking-normal">({selected.size})</span>
      </legend>
      {error ? (
        <LoadError onRetry={reload} />
      ) : (
        <div className="rounded-lg border border-line-strong bg-page">
          <div className="flex items-center gap-2 border-b border-line px-3.5">
            <Search className="h-4 w-4 shrink-0 text-fg-muted" aria-hidden />
            <label htmlFor={searchId} className="sr-only">
              {e.searchMembers}
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(ev) => setQuery(ev.target.value)}
              placeholder={e.searchMembers}
              className="w-full bg-transparent py-2.5 text-fg placeholder:text-fg-muted/60 focus:outline-none"
            />
          </div>
          <ul className="max-h-64 overflow-y-auto p-1.5" aria-busy={!members}>
            {!members && <li className="px-2 py-3 text-sm text-fg-muted">{e.loadingMembers}</li>}
            {members && shown.length === 0 && <li className="px-2 py-3 text-sm text-fg-muted">{e.noMembers}</li>}
            {shown.map((member) => {
              const creator = member.id === creatorId;
              return (
                <li key={member.id}>
                  <label className={`flex items-center gap-3 rounded-md px-2 py-1.5 ${creator ? "cursor-default" : "cursor-pointer hover:bg-surface"}`}>
                    <input
                      type="checkbox"
                      checked={selected.has(member.id)}
                      disabled={creator}
                      onChange={() => toggle(member.id)}
                      className="h-4 w-4 accent-[var(--color-accent)]"
                    />
                    <PersonAvatar person={member} className="h-8 w-8 text-xs" />
                    <span className="min-w-0 truncate text-sm text-fg">{member.name}</span>
                    {creator && <span className="ml-auto shrink-0 text-xs text-fg-muted">{e.creator}</span>}
                  </label>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      <p className="mt-1.5 text-xs text-fg-muted">{e.teamHint}</p>
    </fieldset>
  );
}

/** Current photos (removable, with undo) and new ones waiting to upload. The first that stays is the cover. */
function PhotosField({
  existing,
  removed,
  added,
  onAdd,
  onRemoveExisting,
  onRestoreExisting,
  onRemoveAdded,
}: {
  existing: { id: number; url: string }[];
  removed: Set<number>;
  added: NewPhoto[];
  onAdd: (files: File[]) => void;
  onRemoveExisting: (id: number) => void;
  onRestoreExisting: (id: number) => void;
  onRemoveAdded: (key: number) => void;
}) {
  const { t } = useLanguage();
  const e = t.projects.editor;
  const inputId = useId();
  const tiles = [
    ...existing.map((p) => ({
      key: `e${p.id}`,
      url: p.url,
      gone: removed.has(p.id),
      remove: () => onRemoveExisting(p.id),
      restore: () => onRestoreExisting(p.id),
    })),
    ...added.map((p) => ({ key: `n${p.key}`, url: p.url, gone: false, remove: () => onRemoveAdded(p.key), restore: () => {} })),
  ];
  const coverKey = tiles.find((tile) => !tile.gone)?.key;

  return (
    <div>
      <p className={FIELD_LABEL}>{e.photos}</p>
      {tiles.length > 0 && (
        <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {tiles.map((tile) => (
            <li key={tile.key} className="relative aspect-[3/2] overflow-hidden rounded-lg border border-line-strong bg-page">
              <img src={tile.url} alt="" className={`h-full w-full object-cover ${tile.gone ? "opacity-25 grayscale" : ""}`} />
              {tile.key === coverKey && (
                <span className="absolute bottom-1.5 left-1.5 rounded-md bg-page/85 px-1.5 py-px text-[11px] uppercase tracking-[0.05em] text-accent">
                  {e.cover}
                </span>
              )}
              <button
                type="button"
                onClick={tile.gone ? tile.restore : tile.remove}
                aria-label={tile.gone ? e.restorePhoto : e.removePhoto}
                title={tile.gone ? e.restorePhoto : e.removePhoto}
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-md border border-line-strong bg-page/85 text-fg transition-colors hover:border-accent hover:text-accent"
              >
                {tile.gone ? <Undo2 className="h-3.5 w-3.5" aria-hidden /> : <X className="h-3.5 w-3.5" aria-hidden />}
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {/* The label opens the file picker; the input itself stays hidden but reachable by keyboard */}
        <label htmlFor={inputId} className={`${BUTTON} cursor-pointer has-[+input:focus-visible]:border-accent`}>
          <ImagePlus className="h-3.5 w-3.5" aria-hidden />
          {e.addPhotos}
        </label>
        <input
          id={inputId}
          type="file"
          accept={IMAGE_TYPES.join(",")}
          multiple
          className="sr-only"
          onChange={(ev) => {
            onAdd(Array.from(ev.target.files ?? []));
            ev.target.value = "";
          }}
        />
        <p className="text-xs text-fg-muted">{e.photosHint}</p>
      </div>
    </div>
  );
}
