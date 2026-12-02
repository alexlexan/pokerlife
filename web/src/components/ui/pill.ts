import { cva, type VariantProps } from "class-variance-authority";
import { FOCUS_RING } from "@/lib/ui";

/**
 * The site's button, 1:1 with the Doop `Button` component (canvas xokAQoqFkI):
 * tone solid (main action) | ghost (secondary, outlined); size md 44px | sm 34px.
 * Buttons that stand side by side use the same size. `active` = the done state of a solid action (Вы подписаны).
 * `icon` = the 40px round icon link next to buttons in the profile (Telegram, Twitch…).
 */
export const pill = cva(
  [
    "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-full border font-semibold tracking-[0.01em] transition-opacity hover:opacity-88 disabled:pointer-events-none disabled:opacity-50",
    FOCUS_RING,
  ],
  {
    variants: {
      tone: {
        solid: "border-brand bg-brand text-brand-foreground",
        ghost: "border-line bg-transparent text-foreground",
        active: "border-transparent bg-brand/15 text-brand",
      },
      size: {
        md: "h-11 px-[22px] text-sm",
        sm: "h-[34px] px-3.5 text-13",
        icon: "size-10 border-ink/14 [&_svg]:size-[18px]",
      },
    },
    defaultVariants: { tone: "solid", size: "md" },
  },
);

export type PillProps = VariantProps<typeof pill>;
