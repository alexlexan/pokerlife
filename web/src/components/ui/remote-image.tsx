import Image, { type ImageProps } from "next/image";
import { isOptimizableSrc } from "@/lib/image-hosts";

/**
 * next/image for URLs that come from data (covers, photos, thumbnails, post media). A host outside
 * next.config's remotePatterns would make next/image throw and take the page down, so such a URL is
 * served as is (unoptimized) instead. Use this for every remote `src`; plain `Image` only for local files.
 */
export function RemoteImage({ src, unoptimized, alt, ...props }: Omit<ImageProps, "src"> & { src: string }) {
  return <Image src={src} alt={alt} unoptimized={unoptimized || !isOptimizableSrc(src)} {...props} />;
}
