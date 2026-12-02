import { cn } from "@/lib/utils";

/** Input / textarea box, 1:1 with the Doop `FormField` (canvas xokAQoqFkI): surface-2, hairline, brand focus ring. */
export const FIELD_BOX =
  "w-full min-w-0 rounded-xl border border-line bg-surface-2 px-3.5 text-15 text-foreground placeholder:text-muted-foreground transition-[border-color,box-shadow] focus:border-brand focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent-brand)_22%,transparent)] focus:outline-none aria-invalid:border-[#ff5a5a]";
export const INPUT_BOX = cn(FIELD_BOX, "h-[46px]");
export const TEXTAREA_BOX = cn(FIELD_BOX, "min-h-32 resize-y py-3 leading-relaxed");

/** The uppercase field label (12px, muted). */
export const FIELD_LABEL = "text-xs font-semibold uppercase tracking-[0.06em] text-muted-foreground";

/** Label + control + optional hint, stacked. */
export function FormField({
  label,
  hint,
  error,
  className,
  children,
  htmlFor,
}: {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
  htmlFor?: string;
}) {
  return (
    <div className={cn("flex w-full flex-col gap-1.5", className)}>
      <label htmlFor={htmlFor} className={FIELD_LABEL}>
        {label}
      </label>
      {children}
      {error ? (
        <span className="text-xs text-[#ff7a7a]">{error}</span>
      ) : (
        hint && <span className="text-xs text-muted-foreground">{hint}</span>
      )}
    </div>
  );
}

/** Off-screen honeypot input (`website`): people never see or fill it, form bots do. */
export function Honeypot({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} />
      </label>
    </div>
  );
}
