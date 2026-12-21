import { getThumbnail, getThumbnailId } from "@/lib/thumbnailStorage";
import { useEffect, useState } from "react";

const FALLBACK_THUMBNAIL = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100"><rect width="160" height="100" fill="#f3f4f6"/><path d="M56 65h48l-8-12-10 12-10-15-20 15Z" fill="#9ca3af"/><circle cx="105" cy="35" r="8" fill="#9ca3af"/><rect x="34" y="20" width="92" height="60" rx="5" fill="none" stroke="#9ca3af" stroke-width="4"/></svg>'
)}`;

export default function Thumbnail({ imageKey, saveData }: { imageKey?: string; saveData?: string; }) {
  const [src, setSrc] = useState(FALLBACK_THUMBNAIL);

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    setSrc(FALLBACK_THUMBNAIL);

    const loadThumbnail = async () => {
      let image: Blob | null = null;
      let resolvedImageKey = imageKey;

      try {
        if (saveData !== undefined) {
          resolvedImageKey = await getThumbnailId(saveData);
        }

        if (!resolvedImageKey) return;
        image = await getThumbnail(resolvedImageKey);

        if (!cancelled && image) {
          objectUrl = URL.createObjectURL(image);
          setSrc(objectUrl);
        }
      } catch (error) {
        console.error(error);
      }
    };

    loadThumbnail();

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [imageKey, saveData]);

  return (
    <img
      src={src}
      className="h-20 w-30 shrink-0 rounded object-cover"
      onError={() => setSrc(FALLBACK_THUMBNAIL)}
    />
  );
}
