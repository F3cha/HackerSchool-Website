import { ArrowLeft, ImagePlus, Trash2 } from "lucide-react";
import { useEffect, useId, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate, useParams } from "react-router";
import { ApiError, apiPost, apiRequest, apiUpload } from "../api/client";
import type { BlogPost, Page, Project } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import { LoadError } from "../components/admin/AdminDialog";
import { FormError, TextField } from "../components/AuthForm";
import MarkdownField, { FIELD_BOX as BOX, FIELD_LABEL as LABEL } from "../components/MarkdownField";
import { IMAGE_TYPES, MAX_IMAGE_BYTES } from "../components/useMarkdownImages";
import { useReturnTo } from "../components/returnTo";
import { useLanguage } from "../i18n/context";

// The backend caps a page at 50; enough to pick from for now
const PROJECTS = "/api/projects?size=50";


/**
 * /blog/new and /blog/:id/edit: members write or change a post. A member's post (and every later edit of it) waits for
 * an admin's review; an admin's goes live right away. Only the author or an admin can edit.
 */
export default function BlogEditor() {
  const { user } = useAuth();
  const location = useLocation();
  const { id } = useParams();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  // Clients can't post (the backend refuses them too)
  if (user.role === "CLIENT") return <Navigate to="/blog" replace />;
  const isAdmin = user.role === "ADMIN";
  return id ? <EditExisting key={id} id={Number(id)} userId={user.id} isAdmin={isAdmin} /> : <Editor post={null} isAdmin={isAdmin} />;
}

function EditExisting({ id, userId, isAdmin }: { id: number; userId: number; isAdmin: boolean }) {
  const { data: post, error, reload } = useApi<BlogPost>(`/api/blogposts/${id}`);
  if (error) {
    return (
      <main className="mx-auto max-w-[900px] px-5 py-10">
        <LoadError onRetry={reload} />
      </main>
    );
  }
  if (!post) return <main className="mx-auto h-[60vh] max-w-[900px] animate-pulse px-5 py-10" />;
  // Someone else's post: the backend would refuse the save, so don't offer the form
  if (!isAdmin && post.author?.id !== userId) return <Navigate to={`/blog/${id}`} replace />;
  return <Editor post={post} isAdmin={isAdmin} />;
}

function Editor({ post, isAdmin }: { post: BlogPost | null; isAdmin: boolean }) {
  const { t } = useLanguage();
  const e = t.blog.editor;
  const navigate = useNavigate();
  // Opened from the admin console: back and done go there
  const returnTo = useReturnTo();
  const back = returnTo ?? (post ? `/blog/${post.id}` : "/blog");
  const projects = useApi<Page<Project>>(PROJECTS);

  const [title, setTitle] = useState(post?.title ?? "");
  const [projectId, setProjectId] = useState(post?.project ? String(post.project.id) : "");
  const [content, setContent] = useState(post?.content ?? "");
  // A newly chosen cover, or the current one being removed; neither is sent until saving
  const [image, setImage] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set once the post exists, so a retry after a failed image upload doesn't create a second post
  const [savedId, setSavedId] = useState<number | null>(post?.id ?? null);

  // Images in the text still uploading
  const [uploading, setUploading] = useState(false);

  // Local URL of the chosen image, released when it changes or the page closes
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!image) return setImageUrl(null);
    const url = URL.createObjectURL(image);
    setImageUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [image]);
  const shownImage = imageUrl ?? (removeImage ? null : (post?.imageUrl ?? null));

  const chooseImage = (file: File | undefined) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) return setError(e.errors.imageType);
    if (file.size > MAX_IMAGE_BYTES) return setError(e.errors.imageSize);
    setError(null);
    setImage(file);
    setRemoveImage(false);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    // The textarea is hidden while previewing, so the browser can't point at it: check here
    if (!content.trim()) {
      setPreviewing(false);
      return setError(e.errors.noContent);
    }
    setBusy(true);
    setError(null);

    const input = {
      title: title.trim(),
      content,
      projectId: projectId ? Number(projectId) : null,
    };
    let id = savedId;
    try {
      const saved = id ? await apiRequest<BlogPost>("PUT", `/api/blogposts/${id}`, input) : await apiPost<BlogPost>("/api/blogposts", input);
      id = saved.id;
      setSavedId(id);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 403 ? e.errors.notAllowed : e.errors.saveFailed);
      return setBusy(false);
    }

    // The cover goes separately, once the post exists
    try {
      if (image) await apiUpload("PUT", `/api/blogposts/${id}/image`, "image", image);
      else if (removeImage && post?.imageUrl) await apiRequest("DELETE", `/api/blogposts/${id}/image`);
      navigate(returnTo ?? `/blog/${id}`);
    } catch {
      setError(e.errors.imageFailed);
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-[900px] px-5 py-10">
      <Link to={back} className="mb-8 inline-flex items-center gap-1.5 text-sm uppercase tracking-[0.05em]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {returnTo ? t.admin.content.backToConsole : post ? e.backToPost : t.blog.back}
      </Link>
      <h1 className="text-4xl sm:text-5xl">{post ? e.editTitle : e.title}</h1>
      <p className="mt-3 text-fg-muted">{isAdmin ? e.introAdmin : post?.approved ? e.introEdit : e.intro}</p>

      <form onSubmit={onSubmit} className="mt-8 space-y-6">
        <FormError message={error} />
        <TextField label={e.postTitle} required maxLength={255} autoFocus value={title} onChange={(ev) => setTitle(ev.target.value)} />

        <div>
          <label htmlFor="post-project" className={LABEL}>
            {e.project}
          </label>
          <select id="post-project" value={projectId} onChange={(ev) => setProjectId(ev.target.value)} className={BOX}>
            <option value="">{e.noProject}</option>
            {projects.data?.content.map((project) => (
              <option key={project.id} value={project.id}>
                {project.title}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-xs text-fg-muted">{projects.error ? e.projectsError : e.projectHint}</p>
        </div>

        <CoverField
          url={shownImage}
          onChoose={chooseImage}
          onRemove={() => {
            setImage(null);
            setRemoveImage(true);
          }}
        />

        <MarkdownField
          id="post-content"
          label={e.content}
          value={content}
          setValue={setContent}
          placeholder={e.placeholder}
          previewing={previewing}
          onPreviewingChange={setPreviewing}
          onUploadingChange={setUploading}
        />

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-line pt-6">
          <Link to={back} className="px-3 py-2 text-sm uppercase tracking-[0.05em]">
            {e.cancel}
          </Link>
          {/* Saving mid-upload would keep the placeholder instead of the image */}
          <button type="submit" disabled={busy || uploading} aria-busy={busy} className="btn disabled:cursor-wait disabled:opacity-70">
            {uploading ? e.uploadingImages : busy ? t.admin.saving : post ? (isAdmin ? e.save : e.saveForReview) : isAdmin ? e.publish : e.submit}
          </button>
        </div>
      </form>
    </main>
  );
}

/** The cover as it will look on the post's card, with choose/replace and remove. */
function CoverField({ url, onChoose, onRemove }: { url: string | null; onChoose: (file: File | undefined) => void; onRemove: () => void }) {
  const { t } = useLanguage();
  const e = t.blog.editor;
  const inputId = useId();
  const button =
    "inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-1.5 text-xs font-bold uppercase tracking-[0.04em] text-fg transition-colors hover:border-accent hover:text-accent";

  return (
    <div>
      <p className={LABEL}>{e.cover}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div className="aspect-[3/2] w-48 shrink-0 overflow-hidden rounded-lg border border-line-strong bg-page">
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
            <label htmlFor={inputId} className={`${button} cursor-pointer has-[+input:focus-visible]:border-accent`}>
              <ImagePlus className="h-3.5 w-3.5" aria-hidden />
              {url ? e.replaceCover : e.chooseCover}
            </label>
            <input
              id={inputId}
              type="file"
              accept={IMAGE_TYPES.join(",")}
              className="sr-only"
              onChange={(ev) => {
                onChoose(ev.target.files?.[0]);
                // Picking the same file again should still trigger a change
                ev.target.value = "";
              }}
            />
            {url && (
              <button type="button" onClick={onRemove} className={button}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden />
                {e.removeCover}
              </button>
            )}
          </div>
          <p className="text-xs text-fg-muted">{e.coverHint}</p>
        </div>
      </div>
    </div>
  );
}
