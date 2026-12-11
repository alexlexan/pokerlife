import { useTranslations } from "next-intl";

type PostModalLoaderProps = {
  failed: boolean;
  onClose: () => void;
};

/** Opened without a card summary (e.g. a link inside another post): a spinner until the full post arrives. */
export const PostModalLoader = ({ failed, onClose }: PostModalLoaderProps) => {
  const t = useTranslations("feed");
  return (
    <div
      className="fixed inset-0 z-[60] grid place-items-center bg-[rgb(7_6_11/0.92)] text-white/80"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-busy={!failed}
    >
      {failed ? (
        <p className="text-sm">{t("error")}</p>
      ) : (
        <span className="size-8 animate-spin rounded-full border-2 border-white/30 border-t-white" />
      )}
    </div>
  );
};
