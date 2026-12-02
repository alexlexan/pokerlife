"use client";

import { useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { CircleCheck, Paperclip, Upload, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { Chip } from "@/components/ui/chip";
import { FormField, Honeypot, INPUT_BOX, TEXTAREA_BOX } from "@/components/ui/form-field";
import { pill } from "@/components/ui/pill";
import { useIsDesktop } from "@/hooks/use-is-desktop";
import {
  CONTACT_MAX,
  PROBLEM_KINDS,
  SCREENSHOT_TYPES,
  TEXT_MAX,
  clientContext,
  errorKey,
  screenshotProblem,
  sendFeedback,
  shortPageUrl,
  uploadScreenshot,
  type ProblemKind,
} from "@/lib/feedback";
import { FOCUS_RING } from "@/lib/ui";
import { cn } from "@/lib/utils";

/**
 * «Сообщить о проблеме»: a dialog on desktop, a bottom sheet on phones (Doop frames tpWF6fvout / 8bms4qHSKs).
 * Sends POST /feedback with the page, browser and viewport attached; an optional screenshot is uploaded first.
 */
export function FeedbackDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const desktop = useIsDesktop();
  const t = useTranslations("feedback");
  // a new form each time it opens (drafts and the success state do not outlive a close)
  const [round, setRound] = useState(0);
  const change = (next: boolean) => {
    if (next) setRound((r) => r + 1);
    onOpenChange(next);
  };

  if (desktop) {
    return (
      <Dialog open={open} onOpenChange={change}>
        <DialogContent closeLabel={t("close")} className="max-w-[520px] p-7">
          <FeedbackForm key={round} desktop onDone={() => change(false)} />
        </DialogContent>
      </Dialog>
    );
  }
  return (
    <Sheet open={open} onOpenChange={change}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="max-h-[92dvh] gap-0 overflow-y-auto rounded-t-tile border-line bg-surface px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]"
      >
        <span aria-hidden className="mx-auto mb-4 block h-1 w-9 shrink-0 rounded-full bg-ink/20" />
        <FeedbackForm key={round} desktop={false} onDone={() => change(false)} />
      </SheetContent>
    </Sheet>
  );
}

type State = { step: "edit" | "sending" | "done"; error: string | null };

function FeedbackForm({ desktop, onDone }: { desktop: boolean; onDone: () => void }) {
  const t = useTranslations("feedback");
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const signedInAs = session?.user ? session.user.name || session.user.email : null;
  // what gets attached; the form mounts only in the browser, when the dialog opens
  const [ctx] = useState(() => (typeof window === "undefined" ? null : clientContext()));

  const [kind, setKind] = useState<ProblemKind>("BUG");
  const [text, setText] = useState("");
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [state, setState] = useState<State>({ step: "edit", error: null });
  const fileInput = useRef<HTMLInputElement>(null);
  const ids = useId();

  const Title = desktop ? DialogTitle : SheetTitle;
  const Description = desktop ? DialogDescription : SheetDescription;

  if (state.step === "done") {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center" role="status">
        <CircleCheck className="size-12 text-brand" strokeWidth={1.5} />
        <Title className="font-display text-xl leading-tight">{t("successTitle")}</Title>
        <Description className="max-w-[320px] text-sm text-muted-foreground">{t("successText")}</Description>
        <button type="button" onClick={onDone} className={cn(pill({ tone: "ghost" }), "mt-3")}>
          {t("close")}
        </button>
      </div>
    );
  }

  const pickFile = (f: File | undefined) => {
    if (!f) return;
    const problem = screenshotProblem(f);
    if (problem) {
      setFile(null);
      setFileError(t(problem === "type" ? "errors.screenshotType" : "errors.screenshotSize"));
      return;
    }
    setFileError(null);
    setFile(f);
  };

  const sending = state.step === "sending";
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || sending) return;
    setState({ step: "sending", error: null });
    try {
      const c = clientContext();
      const screenshotUrl = file ? await uploadScreenshot(file) : undefined;
      await sendFeedback(
        {
          kind,
          text: text.trim(),
          ...(email.trim() && !signedInAs ? { contact: email.trim() } : {}),
          ...(signedInAs && session?.user?.email ? { contact: session.user.email } : {}),
          pageUrl: c.pageUrl,
          userAgent: c.userAgent,
          viewport: c.viewport,
          ...(screenshotUrl ? { screenshotUrl } : {}),
          ...(website ? { website } : {}),
        },
        token,
      );
      setState({ step: "done", error: null });
    } catch (err) {
      setState({ step: "edit", error: t(`errors.${errorKey(err)}`) });
    }
  };

  return (
    <form onSubmit={submit} className="relative flex flex-col gap-5" noValidate>
      <div className={cn("flex flex-col gap-1.5", desktop && "pr-10")}>
        <Title className="font-display text-xl leading-tight md:text-[22px]">{t("title")}</Title>
        <Description className="text-sm text-muted-foreground">{desktop ? t("subtitle") : t("subtitleMobile")}</Description>
      </div>

      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 py-0.5 no-scrollbar" role="group" aria-label={t("kindLabel")}>
        {PROBLEM_KINDS.map((k) => (
          <Chip key={k} active={kind === k} onClick={() => setKind(k)}>
            {t(`kinds.${k}`)}
          </Chip>
        ))}
      </div>

      <FormField label={t("textLabel")} htmlFor={`${ids}-text`}>
        <textarea
          id={`${ids}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={TEXT_MAX}
          required
          rows={4}
          placeholder={t(`placeholders.${kind}`)}
          className={TEXTAREA_BOX}
        />
      </FormField>

      <div className="flex flex-col gap-1.5">
        <input
          ref={fileInput}
          type="file"
          accept={SCREENSHOT_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          onChange={(e) => {
            pickFile(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {file ? (
          <div className="flex h-11 items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 text-sm">
            <Paperclip className="size-4 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{file.name}</span>
            <button
              type="button"
              onClick={() => setFile(null)}
              aria-label={t("removeScreenshot")}
              className={cn("grid size-7 cursor-pointer place-items-center rounded-full text-muted-foreground hover:text-foreground", FOCUS_RING)}
            >
              <X className="size-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            className={cn(
              "flex h-11 cursor-pointer items-center gap-2.5 rounded-xl border border-dashed border-ink/15 px-3.5 text-sm text-muted-foreground transition-colors hover:border-ink/30 hover:text-foreground",
              FOCUS_RING,
            )}
          >
            <Upload className="size-4 shrink-0" />
            <span className="flex-1 text-left">{t("attach")}</span>
            {desktop && <span className="text-xs">{t("attachHint")}</span>}
          </button>
        )}
        {fileError && <span className="text-xs text-[#ff7a7a]">{fileError}</span>}
      </div>

      {!signedInAs && (
        <FormField label={t("emailLabel")} htmlFor={`${ids}-email`}>
          <input
            id={`${ids}-email`}
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={CONTACT_MAX}
            placeholder={t("emailPlaceholder")}
            className={INPUT_BOX}
          />
        </FormField>
      )}

      {desktop && ctx && (
        <div className="rounded-xl bg-surface-2 px-3.5 py-3 text-xs leading-relaxed text-muted-foreground">
          <p>
            {t("autoAttached")} <b className="font-semibold text-foreground">{shortPageUrl(ctx.pageUrl)}</b>
          </p>
          <p>
            {ctx.browser} · {ctx.viewport.replace("x", "×")}
            {signedInAs && ` · ${t("signedInAs", { name: signedInAs })}`}
          </p>
        </div>
      )}

      <Honeypot value={website} onChange={setWebsite} />

      {state.error && (
        <p role="alert" className="rounded-xl border border-[#ff5a5a]/40 bg-[#ff5a5a]/10 px-3.5 py-2.5 text-sm text-[#ff9a9a]">
          {state.error}
        </p>
      )}

      <div className={cn("flex items-center gap-4", desktop ? "justify-between" : "flex-col-reverse items-stretch gap-3")}>
        {desktop && (signedInAs || email.trim()) && <span className="text-13 text-muted-foreground">{t("replyNote")}</span>}
        <button
          type="submit"
          disabled={!text.trim() || sending}
          className={cn(pill(), desktop ? "ml-auto" : "w-full")}
        >
          {sending ? t("sending") : t("submit")}
        </button>
      </div>
    </form>
  );
}
