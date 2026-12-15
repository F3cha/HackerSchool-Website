import { useRef, useState, type ClipboardEvent, type DragEvent, type RefObject } from "react";
import { ApiError, apiUpload } from "../api/client";

// Same limits as the backend (LocalStorageService, spring.servlet.multipart.max-file-size)
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export type MarkdownImageLabels = {
  uploading: (name: string) => string;
  imageType: string;
  imageSize: string;
  uploadFailed: string;
  tooMany: string;
};

/**
 * Puts images into Markdown text: each file is uploaded to /api/content-images and `![name](url)` goes where the
 * cursor is. While it uploads, a placeholder holds its place (the preview shows it as "Uploading …"); if the upload
 * fails, the placeholder goes away. Saving the text is what keeps an image: the backend deletes unused ones.
 * Gives handlers for the textarea's paste and drop, and `insert` for an "Insert image" button.
 */
export function useMarkdownImages(
  textareaRef: RefObject<HTMLTextAreaElement | null>,
  setContent: (update: (content: string) => string) => void,
  labels: MarkdownImageLabels,
) {
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const counter = useRef(0);

  function insert(files: File[]) {
    if (files.length === 0) return;
    setError(null);
    const accepted: { file: File; alt: string; marker: string }[] = [];
    for (const file of files) {
      if (!IMAGE_TYPES.includes(file.type)) setError(labels.imageType);
      else if (file.size > MAX_IMAGE_BYTES) setError(labels.imageSize);
      else {
        // Brackets and backslashes would break the Markdown around the description
        const alt =
          file.name
            .replace(/\.[^.]+$/, "")
            .replace(/[[\]\\]/g, "")
            .trim() || "image";
        accepted.push({
          file,
          alt,
          marker: `![${labels.uploading(alt)}](#uploading-${++counter.current})`,
        });
      }
    }
    if (accepted.length === 0) return;

    insertAtCursor(accepted.map((a) => a.marker).join("\n\n"));
    for (const { file, alt, marker } of accepted) {
      setUploading((n) => n + 1);
      apiUpload<{ url: string }>("POST", "/api/content-images", "image", file)
        .then(({ url }) => setContent((c) => c.replace(marker, `![${alt}](${url})`)))
        .catch((err) => {
          setContent((c) => c.replace(marker, ""));
          setError(err instanceof ApiError && err.status === 409 ? labels.tooMany : labels.uploadFailed);
        })
        .finally(() => setUploading((n) => n - 1));
    }
  }

  // An image gets a paragraph of its own; without a textarea (previewing) it goes at the end
  function insertAtCursor(text: string) {
    const textarea = textareaRef.current;
    const value = textarea?.value;
    if (!textarea || value === undefined) {
      setContent((c) => (c.trim() ? `${c.trimEnd()}\n\n${text}\n` : `${text}\n`));
      return;
    }
    const before = value.slice(0, textarea.selectionStart);
    const after = value.slice(textarea.selectionEnd);
    const lead = !before ? "" : before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    const trail = after.startsWith("\n\n") ? "" : after.startsWith("\n") ? "\n" : "\n\n";
    const inserted = lead + text + trail;
    setContent(() => before + inserted + after);
    const cursor = before.length + inserted.length;
    requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  const imageFiles = (list: FileList) => Array.from(list).filter((file) => file.type.startsWith("image/"));

  const textareaProps = {
    // A pasted screenshot or copied image; pasted text is left alone
    onPaste(ev: ClipboardEvent<HTMLTextAreaElement>) {
      const files = imageFiles(ev.clipboardData.files);
      if (files.length === 0) return;
      ev.preventDefault();
      insert(files);
    },
    onDragOver(ev: DragEvent<HTMLTextAreaElement>) {
      if (ev.dataTransfer.types.includes("Files")) ev.preventDefault();
    },
    onDrop(ev: DragEvent<HTMLTextAreaElement>) {
      const files = imageFiles(ev.dataTransfer.files);
      if (ev.dataTransfer.files.length === 0) return;
      ev.preventDefault();
      if (files.length === 0) return setError(labels.imageType);
      insert(files);
    },
  };

  return { insert, uploading: uploading > 0, error, textareaProps };
}
