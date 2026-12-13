import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight, Expand, X } from "lucide-react";
import { toast } from "sonner";
import { imageUrl } from "@/features/data";

const ALLOWED_PHOTO_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTOS = 8;

export function appendSelectedPhotos(
  current: readonly File[],
  incoming: FileList | null,
  existingCount = 0,
): File[] {
  const picked = Array.from(incoming ?? []);
  if (!picked.length) return [...current];

  const valid = picked.filter((file) => {
    if (!ALLOWED_PHOTO_TYPES.has(file.type)) {
      toast.error(`${file.name}: choose a JPG, PNG, or WebP image.`);
      return false;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      toast.error(`${file.name}: photo must be smaller than 5 MB.`);
      return false;
    }
    return true;
  });

  const combined = [...current];
  for (const file of valid) {
    const duplicate = combined.some(
      (f) => f.name === file.name && f.size === file.size && f.lastModified === file.lastModified,
    );
    if (!duplicate) combined.push(file);
  }

  const maxAllowed = Math.max(0, MAX_PHOTOS - existingCount);
  if (combined.length > maxAllowed) {
    toast.error(`You can attach up to ${MAX_PHOTOS} photos in total.`);
    return combined.slice(0, maxAllowed);
  }
  return combined;
}

function useResolvedImages(paths: readonly string[]) {
  const [urls, setUrls] = useState<string[]>([]);
  const pathKey = paths.filter(Boolean).join("|");

  useEffect(() => {
    let active = true;
    const validPaths = pathKey ? pathKey.split("|") : [];
    if (!validPaths.length) {
      setUrls([]);
      return;
    }
    Promise.all(validPaths.map((path) => imageUrl(path).catch(() => ""))).then((resolved) => {
      if (!active) return;
      setUrls(resolved.filter(Boolean));
    });
    return () => {
      active = false;
    };
  }, [pathKey]);

  return urls;
}

export function CardPhotoCarousel({
  paths,
  alt,
  fallback,
  priority = false,
}: {
  paths: readonly string[];
  alt: string;
  fallback: ReactNode;
  priority?: boolean;
}) {
  const resolved = useResolvedImages(paths);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [index, setIndex] = useState(0);

  const pathKey = paths.join("|");
  const urls = useMemo(() => resolved.filter((url) => !failed[url]), [resolved, failed]);

  useEffect(() => {
    setIndex(0);
  }, [pathKey]);

  const safeIndex = urls.length ? index % urls.length : 0;
  const current = urls[safeIndex];

  if (!current) {
    return <>{fallback}</>;
  }

  return (
    <>
      <img
        src={current}
        alt={`${alt}${urls.length > 1 ? ` (${safeIndex + 1} of ${urls.length})` : ""}`}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        decoding="async"
        onError={() => setFailed((prev) => ({ ...prev, [current]: true }))}
      />
      {urls.length > 1 && (
        <>
          <button
            type="button"
            className="card-photo-nav card-photo-prev"
            aria-label="Previous photo"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIndex((i) => (i - 1 + urls.length) % urls.length);
            }}
          >
            <ChevronLeft size={16} />
          </button>
          <button
            type="button"
            className="card-photo-nav card-photo-next"
            aria-label="Next photo"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setIndex((i) => (i + 1) % urls.length);
            }}
          >
            <ChevronRight size={16} />
          </button>
          <span className="card-photo-count">
            {safeIndex + 1}/{urls.length}
          </span>
        </>
      )}
    </>
  );
}

export function DetailPhotoGallery({
  paths,
  alt,
  fallback,
}: {
  paths: readonly string[];
  alt: string;
  fallback: ReactNode;
}) {
  const resolved = useResolvedImages(paths);
  const [failed, setFailed] = useState<Record<string, boolean>>({});
  const [index, setIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const pathKey = paths.join("|");
  const urls = useMemo(() => resolved.filter((url) => !failed[url]), [resolved, failed]);

  useEffect(() => {
    setIndex(0);
  }, [pathKey]);

  useEffect(() => {
    if (!lightboxOpen || !urls.length) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setLightboxOpen(false);
      else if (e.key === "ArrowLeft") setIndex((i) => (i - 1 + urls.length) % urls.length);
      else if (e.key === "ArrowRight") setIndex((i) => (i + 1) % urls.length);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen, urls.length]);

  if (!urls.length) {
    return (
      <div className="detail-gallery-empty">
        <div className="loading">{fallback}</div>
      </div>
    );
  }

  const safeIndex = index % urls.length;
  const current = urls[safeIndex] ?? urls[0]!;

  return (
    <>
      <div className="detail-gallery-wrap">
        <div className="detail-gallery-stage">
          <img
            src={current}
            alt={`${alt} — photo ${safeIndex + 1} of ${urls.length}`}
            loading={safeIndex === 0 ? "eager" : "lazy"}
            fetchPriority={safeIndex === 0 ? "high" : "auto"}
            decoding="async"
            onClick={() => setLightboxOpen(true)}
            onError={() => setFailed((prev) => ({ ...prev, [current]: true }))}
          />
          {urls.length > 1 && (
            <>
              <button
                type="button"
                className="gallery-arrow gallery-arrow-prev"
                aria-label="Previous photo"
                onClick={() => setIndex((i) => (i - 1 + urls.length) % urls.length)}
              >
                <ChevronLeft size={20} />
              </button>
              <button
                type="button"
                className="gallery-arrow gallery-arrow-next"
                aria-label="Next photo"
                onClick={() => setIndex((i) => (i + 1) % urls.length)}
              >
                <ChevronRight size={20} />
              </button>
            </>
          )}
          <div className="gallery-toolbar">
            <span className="gallery-counter">
              {safeIndex + 1} / {urls.length}
            </span>
            <button
              type="button"
              className="gallery-expand-btn"
              onClick={() => setLightboxOpen(true)}
            >
              <Expand size={14} />
              Full quality
            </button>
          </div>
        </div>

        {urls.length > 1 && (
          <div className="detail-gallery-thumbs" role="list" aria-label="Property photos">
            {urls.map((url, idx) => (
              <button
                key={url}
                type="button"
                className={idx === safeIndex ? "gallery-thumb active" : "gallery-thumb"}
                aria-label={`View photo ${idx + 1}`}
                aria-current={idx === safeIndex ? "true" : undefined}
                onClick={() => setIndex(idx)}
              >
                <img
                  src={url}
                  alt={`${alt} thumbnail ${idx + 1}`}
                  loading="lazy"
                  decoding="async"
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {lightboxOpen && (
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} full quality photo viewer`}
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            className="lightbox-close"
            aria-label="Close full quality view"
            onClick={() => setLightboxOpen(false)}
          >
            <X size={20} />
          </button>
          {urls.length > 1 && (
            <>
              <button
                type="button"
                className="lightbox-arrow lightbox-prev"
                aria-label="Previous photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex((i) => (i - 1 + urls.length) % urls.length);
                }}
              >
                <ChevronLeft size={24} />
              </button>
              <button
                type="button"
                className="lightbox-arrow lightbox-next"
                aria-label="Next photo"
                onClick={(e) => {
                  e.stopPropagation();
                  setIndex((i) => (i + 1) % urls.length);
                }}
              >
                <ChevronRight size={24} />
              </button>
            </>
          )}
          <img
            src={current}
            alt={`${alt} — full quality ${safeIndex + 1} of ${urls.length}`}
            onClick={(e) => e.stopPropagation()}
          />
          <div className="lightbox-caption">
            Photo {safeIndex + 1} of {urls.length}
          </div>
        </div>
      )}
    </>
  );
}

export function SelectedPhotoPreviews({
  files,
  onRemove,
}: {
  files: readonly File[];
  onRemove: (index: number) => void;
}) {
  const [dims, setDims] = useState<Record<string, { w: number; h: number }>>({});
  const previews = useMemo(
    () =>
      files.map((file) => ({
        key: `${file.name}-${file.size}-${file.lastModified}`,
        name: file.name,
        sizeKb: Math.max(1, Math.round(file.size / 1024)),
        url: URL.createObjectURL(file),
      })),
    [files],
  );

  useEffect(() => {
    return () => {
      for (const item of previews) URL.revokeObjectURL(item.url);
    };
  }, [previews]);

  if (!previews.length) return null;

  return (
    <div className="upload-preview-grid">
      {previews.map((item, idx) => {
        const d = dims[item.key];
        const isLowRes = d ? d.w < 600 || d.h < 400 : false;
        return (
          <div className="upload-preview-item" key={`${item.key}-${idx}`}>
            <img
              src={item.url}
              alt={item.name}
              onLoad={(e) => {
                const img = e.currentTarget;
                setDims((prev) => ({
                  ...prev,
                  [item.key]: { w: img.naturalWidth, h: img.naturalHeight },
                }));
              }}
            />
            <button
              type="button"
              className="upload-preview-remove"
              aria-label={`Remove ${item.name}`}
              onClick={() => onRemove(idx)}
            >
              <X size={13} />
            </button>
            <span className={isLowRes ? "upload-preview-meta is-warning" : "upload-preview-meta"}>
              {d ? (isLowRes ? `Low res ${d.w}×${d.h}` : `${d.w}×${d.h}`) : `${item.sizeKb} KB`}
            </span>
          </div>
        );
      })}
    </div>
  );
}
