import type { Components } from "react-markdown";
import { RemoteImage } from "@/components/ui/remote-image";
import { POST_MEDIA_SIZES } from "@/lib/ui";
import { MdLink } from "./md-link";

/** How post markdown maps to elements: headings stay paragraph-sized, links via MdLink, images optimized. */
export const mdComponents: Components = {
  h1: ({ children }) => <p className="mb-1 font-bold">{children}</p>,
  h2: ({ children }) => <p className="mb-1 font-semibold">{children}</p>,
  h3: ({ children }) => <p className="mb-0.5 font-semibold">{children}</p>,
  p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
  strong: ({ children }) => <strong className="font-semibold text-foreground">{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  a: ({ href, children }) => <MdLink href={href}>{children}</MdLink>,
  img: ({ src, alt }) => (
    <span className="my-3 block overflow-hidden rounded-[10px]">
      <RemoteImage
        src={String(src ?? "")}
        alt={alt ?? ""}
        width={1600}
        height={1000}
        sizes={POST_MEDIA_SIZES}
        className="h-auto w-full"
      />
    </span>
  ),
};
