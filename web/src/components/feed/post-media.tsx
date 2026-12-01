import { isVideoUrl } from "@/lib/derive";
import { cn } from "@/lib/utils";
import { ImageCarousel } from "./image-carousel";

/**
 * Post media without hooks, so Server Components can render it: a single image/video fills the frame;
 * several images become a carousel (a client island). Same markup as `Media` in post-modal.tsx.
 */
export function PostMedia({ urls, alt, fill }: { urls: string[]; alt: string; fill?: boolean }) {
  const first = urls[0];
  const images = urls.filter((u) => !isVideoUrl(u));

  if (isVideoUrl(first)) {
    return (
      <video
        src={first}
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
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={first} alt={alt} loading="lazy" decoding="async" className="size-full object-contain" />;
}
