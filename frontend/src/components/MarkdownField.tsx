import { ImagePlus } from "lucide-react";
import { useEffect, useRef, type Dispatch, type SetStateAction } from "react";
import { useLanguage } from "../i18n/context";
import Markdown from "./Markdown";
import { IMAGE_TYPES, useMarkdownImages } from "./useMarkdownImages";

export const FIELD_BOX = "w-full rounded-lg border border-line-strong bg-page px-3.5 py-2.5 text-fg transition-colors focus:border-accent focus:outline-none";
export const FIELD_LABEL = "mb-1.5 block text-xs font-bold uppercase tracking-[0.05em] text-fg-muted";
const TAB = (active: boolean) =>
  `rounded-md px-3 py-1.5 text-xs font-bold uppercase tracking-[0.04em] transition-colors ${active ? "bg-button text-black" : "text-fg-muted hover:text-fg"}`;

/**
 * A Markdown text box with Write / Preview tabs, and images placed in the text: the Insert image button, or pasting
 * or dropping them in (see useMarkdownImages). Used by the post and project editors. The parent owns `previewing`, so
 * it can switch back to Write to point at an empty text, and hears through `onUploadingChange` whether images are
 * still uploading (saving then would keep a placeholder instead of the image).
 */
export default function MarkdownField({
  id,
  label,
  value,
  setValue,
  placeholder,
  previewing,
  onPreviewingChange,
  onUploadingChange,
}: {
  id: string;
  label: string;
  value: string;
  setValue: Dispatch<SetStateAction<string>>;
  placeholder: string;
  previewing: boolean;
  onPreviewingChange: (previewing: boolean) => void;
  onUploadingChange: (uploading: boolean) => void;
}) {
  const { t } = useLanguage();
  const e = t.blog.editor;
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const images = useMarkdownImages(textareaRef, setValue, {
    uploading: e.uploadingImage,
    imageType: e.errors.imageType,
    imageSize: e.errors.imageSize,
    uploadFailed: e.errors.textImageFailed,
    tooMany: e.errors.tooManyImages,
  });
  useEffect(() => onUploadingChange(images.uploading), [images.uploading, onUploadingChange]);

  // The textarea goes away while previewing; remember where the writer was, and put them back there on Write
  const position = useRef<{ scrollTop: number; start: number; end: number } | null>(null);
  const setPreviewing = (next: boolean) => {
    const textarea = textareaRef.current;
    if (next && textarea) position.current = { scrollTop: textarea.scrollTop, start: textarea.selectionStart, end: textarea.selectionEnd };
    onPreviewingChange(next);
  };
  useEffect(() => {
    const textarea = textareaRef.current;
    const saved = position.current;
    if (previewing || !textarea || !saved) return;
    // Without preventScroll, focusing would scroll the page to the textarea
    textarea.focus({ preventScroll: true });
    textarea.setSelectionRange(saved.start, saved.end);
    textarea.scrollTop = saved.scrollTop;
    position.current = null;
  }, [previewing]);

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-end justify-between gap-2">
        <label htmlFor={id} className={`${FIELD_LABEL} mb-0`}>
          {label}
        </label>
        <div className="flex flex-wrap items-center gap-2">
          {!previewing && (
            <>
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line-strong px-3 py-2 text-xs font-bold uppercase tracking-[0.04em] text-fg-muted transition-colors hover:border-accent hover:text-fg"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden />
                {e.insertImage}
              </button>
              <input
                ref={fileInput}
                type="file"
                accept={IMAGE_TYPES.join(",")}
                multiple
                hidden
                onChange={(ev) => {
                  images.insert(Array.from(ev.target.files ?? []));
                  ev.target.value = "";
                }}
              />
            </>
          )}
          <div role="tablist" aria-label={label} className="flex gap-1 rounded-lg border border-line bg-surface p-1">
            <button type="button" role="tab" aria-selected={!previewing} onClick={() => setPreviewing(false)} className={TAB(!previewing)}>
              {e.write}
            </button>
            <button type="button" role="tab" aria-selected={previewing} onClick={() => setPreviewing(true)} className={TAB(previewing)}>
              {e.preview}
            </button>
          </div>
        </div>
      </div>
      {previewing ? (
        <div className="min-h-[24rem] rounded-lg border border-line bg-surface-2 p-5 text-lg leading-relaxed">
          {value.trim() ? <Markdown>{value}</Markdown> : <p className="text-fg-muted">{e.nothingToPreview}</p>}
        </div>
      ) : (
        <textarea
          id={id}
          ref={textareaRef}
          rows={18}
          value={value}
          onChange={(ev) => setValue(ev.target.value)}
          {...images.textareaProps}
          placeholder={placeholder}
          aria-describedby={`${id}-hint`}
          className={`${FIELD_BOX} font-mono text-sm leading-relaxed placeholder:text-fg-muted/60`}
        />
      )}
      {images.error && (
        <p role="alert" className="mt-1.5 text-sm text-red-400">
          {images.error}
        </p>
      )}
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-fg-muted">
        {e.markdownHint} {e.imageHint}
      </p>
    </div>
  );
}
