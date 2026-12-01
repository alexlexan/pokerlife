"use client";

import { useState, type ReactNode } from "react";
import { UnderlineTabs, type UnderlineTab } from "./underline-tabs";

/**
 * Underline tabs over server-rendered panels: every panel is in the HTML (search engines and no-JS
 * readers see all tabs), the client only toggles `hidden`. Panels stay mounted, so their own state
 * (filters, «Show all») survives a tab switch. A single tab shows its panel without a tab bar.
 */
export function TabPanels<T extends string>({
  items,
  initial,
  panels,
  className,
  panelsClassName,
}: {
  items: UnderlineTab<T>[];
  initial: T;
  panels: Partial<Record<T, ReactNode>>;
  className?: string;
  panelsClassName?: string;
}) {
  const [tab, setTab] = useState<T>(initial);

  return (
    <>
      {items.length > 1 && <UnderlineTabs className={className} value={tab} onChange={setTab} items={items} />}
      <div className={panelsClassName}>
        {items.map((item) => (
          <div key={item.value} role={items.length > 1 ? "tabpanel" : undefined} hidden={item.value !== tab}>
            {panels[item.value]}
          </div>
        ))}
      </div>
    </>
  );
}
