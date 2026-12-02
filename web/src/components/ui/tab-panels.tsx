"use client";

import { useState, type ReactNode } from "react";
import { UnderlineTabs, panelId, tabId, type UnderlineTab } from "./underline-tabs";

/**
 * Underline tabs over server-rendered panels: every panel is in the HTML (search engines and no-JS
 * readers see all tabs), the client only toggles `hidden`. Panels stay mounted, so their own state
 * (filters, «Show all») survives a tab switch. A single tab shows its panel without a tab bar.
 * Without JS the inactive panels stay `hidden` (their content is still in the HTML for crawlers) —
 * accepted: the tab bar itself needs JS anyway.
 * Ids are `tab-<value>` / `panel-<value>`, so one TabPanels per page.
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
        {items.map((item) =>
          items.length > 1 ? (
            <div
              key={item.value}
              role="tabpanel"
              id={panelId(item.value)}
              aria-labelledby={tabId(item.value)}
              hidden={item.value !== tab}
            >
              {panels[item.value]}
            </div>
          ) : (
            <div key={item.value} hidden={item.value !== tab}>{panels[item.value]}</div>
          ),
        )}
      </div>
    </>
  );
}
