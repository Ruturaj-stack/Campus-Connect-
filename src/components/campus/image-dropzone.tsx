import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, UploadCloud } from "lucide-react";

const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 5 * 1024 * 1024;

export function ImageDropzone({
  files,
  onChange,
  max = 8,
  label = "Photos",
  hint = "JPG, PNG or WebP · up to 8 photos · max 5 MB each",
}: {
  files: File[];
  onChange: (files: File[]) => void;
  max?: number;
  label?: string;
  hint?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState("");
  const [previews, setPreviews] = useState<{ file: File; url: string }[]>([]);

  useEffect(() => {
    const next = files.map((file) => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(next);
    return () => {
      for (const preview of next) URL.revokeObjectURL(preview.url);
    };
  }, [files]);

  const add = useCallback(
    (incoming: FileList | File[]) => {
      const list = Array.from(incoming);
      const accepted: File[] = [];
      let message = "";
      for (const file of list) {
        if (!ACCEPTED.includes(file.type)) {
          message = "Only JPG, PNG or WebP images can be uploaded.";
          continue;
        }
        if (file.size > MAX_BYTES) {
          message = "Each photo must be smaller than 5 MB.";
          continue;
        }
        accepted.push(file);
      }
      const merged = [...files, ...accepted].slice(0, max);
      if (files.length + accepted.length > max) {
        message = `You can upload up to ${max} photos.`;
      }
      setError(message);
      onChange(merged);
    },
    [files, max, onChange],
  );

  function remove(index: number) {
    onChange(files.filter((_, i) => i !== index));
  }

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <span className="field-label m-0">{label}</span>
        <span className="text-[11px] text-muted-foreground">
          {files.length}/{max} selected
        </span>
      </div>
      <div
        role="button"
        tabIndex={0}
        aria-label="Add photos by clicking or dropping files"
        onClick={() => inputRef.current?.click()}
        onKeyDown={(event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(event) => {
          event.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragging(false);
          add(event.dataTransfer.files);
        }}
        className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
          dragging
            ? "border-[var(--primary)] bg-[var(--tint)]"
            : "border-border bg-surface hover:border-[var(--primary)] hover:bg-[var(--tint)]"
        }`}
      >
        <span className="grid h-10 w-10 place-items-center rounded-full border border-border bg-surface text-[var(--primary-strong)]">
          {dragging ? <UploadCloud className="h-5 w-5" /> : <ImagePlus className="h-5 w-5" />}
        </span>
        <span className="text-sm font-medium text-foreground">
          Drag photos here or{" "}
          <span className="text-[var(--primary-strong)] underline underline-offset-4">browse</span>
        </span>
        <span className="text-[11px] text-muted-foreground">{hint}</span>
        <input
          ref={inputRef}
          type="file"
          accept={ACCEPTED.join(",")}
          multiple
          className="sr-only"
          onChange={(event) => {
            if (event.target.files) add(event.target.files);
            event.target.value = "";
          }}
        />
      </div>
      {error ? (
        <p className="mt-2 text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}
      {previews.length ? (
        <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {previews.map((preview, index) => (
            <li
              key={`${preview.file.name}-${index}`}
              className="group relative aspect-square overflow-hidden rounded-lg border border-border bg-surface-2"
            >
              <img
                src={preview.url}
                alt={`Selected photo ${index + 1}: ${preview.file.name}`}
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => remove(index)}
                aria-label={`Remove ${preview.file.name}`}
                className="absolute right-1 top-1 grid h-7 w-7 place-items-center rounded-full bg-black/65 text-white opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
