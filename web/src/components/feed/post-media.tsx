import { isVideoUrl } from "@/lib/derive";
import { POST_MEDIA_SIZES } from "@/lib/ui";
import { cn } from "@/lib/utils";
import { RemoteImage } from "@/components/ui/remote-image";
import { ImageCarousel } from "./image-carousel";

/**
 * Post media without hooks, so Server Components can render it: a single image/video fills the frame;
 * several images become a carousel (a client island). Same markup as `Media` in post-modal.tsx.
 */
export function PostMedia({
  urls,
  poster,
  alt,
  fill,
}: {
  urls: string[];
  /** Cover image of a video post (`posterUrl`): shown until play instead of a frame of the video. */
  poster?: string | null;
  alt: string;
  fill?: boolean;
}) {
  const first = urls[0];
  const images = urls.filter((u) => !isVideoUrl(u));

  if (isVideoUrl(first)) {
    return (
      <video
        src={first}
        poster={poster ?? undefined}
        controls
        playsInline
        preload="metadata"
        className={cn("max-h-full max-w-full", fill && "size-full object-contain")}
      />
    );
  }
  if (images.length > 1) {
    return (
      <div className="w-full">
        <ImageCarousel urls={images} alt={alt} />
      </div>
    );
  }
  // fills the caller's sized media box (aspect box on the page, grid cell in the modal) — no layout shift
  return (
    <div className="relative size-full">
      <RemoteImage src={first} alt={alt} fill loading="eager" fetchPriority="high" sizes={POST_MEDIA_SIZES} className="object-contain" />
    </div>
  );
}
