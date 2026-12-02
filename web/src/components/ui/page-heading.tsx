export function PageHeading({
  eyebrow,
  title,
  aside,
}: {
  eyebrow?: React.ReactNode;
  title: string;
  aside?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 pt-6 md:flex-row md:items-end md:justify-between md:pt-11">
      <div>
        {eyebrow && <p className="eyebrow flex items-center gap-2">{eyebrow}</p>}
        <h1 className="mt-2 text-[32px] leading-none md:mt-3 md:text-[52px]">{title}</h1>
      </div>
      {aside}
    </div>
  );
}
