"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { CircleCheck } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { FIELD_LABEL, FormField, Honeypot, INPUT_BOX, TEXTAREA_BOX } from "@/components/ui/form-field";
import { pill } from "@/components/ui/pill";
import {
  CONTACT_MAX,
  PARTNER_INTERESTS,
  TEXT_MAX,
  clientContext,
  errorKey,
  sendFeedback,
  type PartnerInterest,
} from "@/lib/feedback";

/** «Оставьте заявку» on /partners → POST /feedback kind PARTNER (contact required). */
export function PartnerForm() {
  const t = useTranslations("partners.form");
  const tf = useTranslations("feedback");
  const { data: session } = useSession();
  const token = (session as { accessToken?: string } | null)?.accessToken;
  const ids = useId();

  const [name, setName] = useState("");
  const [company, setCompany] = useState("");
  const [contact, setContact] = useState("");
  const [interest, setInterest] = useState<PartnerInterest[]>([]);
  const [text, setText] = useState("");
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  if (done) {
    return (
      <div className="flex flex-col items-start gap-3 py-4" role="status">
        <CircleCheck className="size-10 text-brand" strokeWidth={1.5} />
        <h2 className="text-2xl">{t("successTitle")}</h2>
        <p className="text-sm text-muted-foreground">{t("successText")}</p>
      </div>
    );
  }

  const contactMissing = !contact.trim();
  const textMissing = !text.trim();
  const toggle = (i: PartnerInterest) => setInterest((v) => (v.includes(i) ? v.filter((x) => x !== i) : [...v, i]));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (contactMissing || textMissing || sending) return;
    setSending(true);
    setError(null);
    try {
      const c = clientContext();
      await sendFeedback(
        {
          kind: "PARTNER",
          text: text.trim(),
          contact: contact.trim(),
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(company.trim() ? { company: company.trim() } : {}),
          interest,
          pageUrl: c.pageUrl,
          userAgent: c.userAgent,
          viewport: c.viewport,
          ...(website ? { website } : {}),
        },
        token,
      );
      setDone(true);
    } catch (err) {
      setError(tf(`errors.${errorKey(err)}`));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="relative flex flex-col gap-[18px]">
      <h2 className="text-[22px] md:text-2xl">{t("title")}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label={t("name")} htmlFor={`${ids}-name`}>
          <input id={`${ids}-name`} value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="name" className={INPUT_BOX} />
        </FormField>
        <FormField label={t("company")} htmlFor={`${ids}-company`}>
          <input id={`${ids}-company`} value={company} onChange={(e) => setCompany(e.target.value)} maxLength={150} autoComplete="organization" className={INPUT_BOX} />
        </FormField>
      </div>
      <FormField
        label={t("contact")}
        htmlFor={`${ids}-contact`}
        hint={t("contactHint")}
        error={touched && contactMissing ? t("contactRequired") : undefined}
      >
        <input
          id={`${ids}-contact`}
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          maxLength={CONTACT_MAX}
          required
          aria-invalid={touched && contactMissing}
          placeholder={t("contactPlaceholder")}
          className={INPUT_BOX}
        />
      </FormField>
      <div className="flex flex-col gap-2">
        <span className={FIELD_LABEL}>{t("interest")}</span>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t("interest")}>
          {PARTNER_INTERESTS.map((i) => (
            <Chip key={i} active={interest.includes(i)} onClick={() => toggle(i)}>
              {t(`interests.${i}`)}
            </Chip>
          ))}
        </div>
      </div>
      <FormField label={t("text")} htmlFor={`${ids}-text`} error={touched && textMissing ? t("textRequired") : undefined}>
        <textarea
          id={`${ids}-text`}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={TEXT_MAX}
          required
          aria-invalid={touched && textMissing}
          rows={4}
          placeholder={t("textPlaceholder")}
          className={TEXTAREA_BOX}
        />
      </FormField>
      <Honeypot value={website} onChange={setWebsite} />
      {error && (
        <p role="alert" className="rounded-xl border border-[#ff5a5a]/40 bg-[#ff5a5a]/10 px-3.5 py-2.5 text-sm text-[#ff9a9a]">
          {error}
        </p>
      )}
      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:gap-4">
        <button type="submit" disabled={sending} className={pill()}>
          {sending ? t("sending") : t("submit")}
        </button>
        <span className="text-13 text-muted-foreground">{t("consent")}</span>
      </div>
    </form>
  );
}
