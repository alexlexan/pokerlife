import { useTranslations } from "next-intl";

/** The row of keys under the player; only where there is a mouse, so most likely a keyboard. */
export const ShortcutHints = () => {
  const t = useTranslations("learnVideos.keys");
  const rows = [
    { keys: [t("space")], text: t("pause") },
    { keys: ["←", "→"], text: t("seek") },
    { keys: ["↑", "↓"], text: t("volume") },
    { keys: ["M"], text: t("mute") },
    { keys: ["F"], text: t("fullscreen") },
  ];
  return (
    <div className="mt-3.5 hidden flex-wrap gap-x-5 gap-y-2.5 text-13 text-muted-foreground md:pointer-fine:flex">
      {rows.map((r) => (
        <span key={r.text} className="inline-flex items-center gap-1.5">
          {r.keys.map((k) => (
            <kbd key={k} className="grid h-7 min-w-7 place-items-center rounded-lg border border-ink/9 bg-surface px-2 font-[inherit] text-xs font-semibold text-ink">{k}</kbd>
          ))}
          {r.text}
        </span>
      ))}
    </div>
  );
};
