import { MessageCircle, Send } from "lucide-react";
import { pill } from "@/components/ui/pill";
import { cn } from "@/lib/utils";
import type { shareLinks } from "../lib/share-links";

type ShareIconsProps = {
  links: ReturnType<typeof shareLinks>;
  label: string;
  /** Called when a share link is clicked (the link still opens). */
  onShare?: (method: "telegram" | "x" | "whatsapp") => void;
};

const XLogo = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
  </svg>
);

/** Round share links: Telegram, X, WhatsApp. */
export const ShareIcons = ({ links, label, onShare }: ShareIconsProps) => {
  const items = [
    { method: "telegram" as const, name: "Telegram", href: links.telegram, icon: <Send aria-hidden /> },
    { method: "x" as const, name: "X", href: links.x, icon: <XLogo /> },
    { method: "whatsapp" as const, name: "WhatsApp", href: links.whatsapp, icon: <MessageCircle aria-hidden /> },
  ];
  return (
    <div className="mt-4 flex items-center gap-2.5">
      <span className="text-sm text-muted-foreground">{label}</span>
      {items.map((i) => (
        <a
          key={i.name}
          href={i.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={i.name}
          onClick={() => onShare?.(i.method)}
          className={cn(pill({ tone: "ghost", size: "icon" }), "size-9")}
        >
          {i.icon}
        </a>
      ))}
    </div>
  );
};
