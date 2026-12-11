import { Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { postPlatform } from "../lib/post-platform";

type PlatformIconProps = {
  post: Parameters<typeof postPlatform>[0];
  /** Size classes, e.g. "size-3.5". */
  className?: string;
};

type XLogoProps = {
  className?: string;
};

const XLogo = ({ className }: XLogoProps) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

/** Where an author post was published: the Telegram plane or the X logo. Nothing for news. */
export const PlatformIcon = ({ post, className }: PlatformIconProps) => {
  const platform = postPlatform(post);
  if (platform === "x") return <XLogo className={cn("text-foreground", className)} />;
  if (platform === "telegram") return <Send aria-hidden className={cn("text-[#2AABEE]", className)} />;
  return null;
};
