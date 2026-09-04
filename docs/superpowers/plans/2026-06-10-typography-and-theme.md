# Typography & Theme Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Geist font with Golos Text (Cyrillic support) and update the color palette to Crimson Red accent with proper dark/light themes.

**Architecture:** Two focused changes — font swap in layout.tsx, color token update in globals.css. No new dependencies beyond what next/font/google already provides.

**Tech Stack:** Next.js 16, next/font/google, Tailwind v4, CSS custom properties (oklch)

---

### Task 1: Swap font to Golos Text

**Files:**
- Modify: `web/src/app/[locale]/layout.tsx`

- [ ] **Step 1: Read the current layout file**

```bash
cat /Users/aleks/Documents/PokerLife/web/src/app/[locale]/layout.tsx
```

- [ ] **Step 2: Replace the font import and application**

Replace the entire file with:

```tsx
import type { Metadata } from "next";
import { Golos_Text } from "next/font/google";
import "../globals.css";
import { getMessages } from "next-intl/server";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import { Providers } from "@/components/providers";
import { Header } from "@/components/header";

const golosText = Golos_Text({
  variable: "--font-sans",
  subsets: ["latin", "cyrillic"],
  weight: ["400", "600", "700"],
});

export const metadata: Metadata = {
  title: "PokerLife",
  description: "The world of professional poker",
};

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;

  if (!routing.locales.includes(locale as "en" | "ru")) {
    notFound();
  }

  const messages = await getMessages();

  return (
    <html lang={locale} className={`${golosText.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <Providers messages={messages} locale={locale}>
          <Header />
          <main className="flex-1">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd /Users/aleks/Documents/PokerLife/web && npx tsc --noEmit 2>&1 | head -20
```

Expected: no errors.

- [ ] **Step 4: Verify font loads in browser**

```bash
cd /Users/aleks/Documents/PokerLife/web && npm run dev
```

Open http://localhost:3000 — text should render in Golos Text (rounder, softer than Geist). Cyrillic должно отображаться корректно.

---

### Task 2: Update color palette in globals.css

**Files:**
- Modify: `web/src/app/globals.css`

- [ ] **Step 1: Replace `:root` and `.dark` color tokens**

In `/Users/aleks/Documents/PokerLife/web/src/app/globals.css`, replace the `:root { ... }` block with:

```css
:root {
  --background: oklch(0.984 0 0);
  --foreground: oklch(0.145 0 0);
  --card: oklch(1 0 0);
  --card-foreground: oklch(0.145 0 0);
  --popover: oklch(1 0 0);
  --popover-foreground: oklch(0.145 0 0);
  --primary: oklch(0.474 0.223 21.5);
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.94 0 0);
  --secondary-foreground: oklch(0.205 0 0);
  --muted: oklch(0.94 0 0);
  --muted-foreground: oklch(0.6 0 0);
  --accent: oklch(0.94 0 0);
  --accent-foreground: oklch(0.205 0 0);
  --destructive: oklch(0.577 0.245 27.325);
  --border: oklch(0.9 0 0);
  --input: oklch(0.9 0 0);
  --ring: oklch(0.474 0.223 21.5);
  --chart-1: oklch(0.474 0.223 21.5);
  --chart-2: oklch(0.556 0 0);
  --chart-3: oklch(0.439 0 0);
  --chart-4: oklch(0.371 0 0);
  --chart-5: oklch(0.269 0 0);
  --radius: 0.625rem;
  --sidebar: oklch(0.984 0 0);
  --sidebar-foreground: oklch(0.145 0 0);
  --sidebar-primary: oklch(0.474 0.223 21.5);
  --sidebar-primary-foreground: oklch(1 0 0);
  --sidebar-accent: oklch(0.94 0 0);
  --sidebar-accent-foreground: oklch(0.205 0 0);
  --sidebar-border: oklch(0.9 0 0);
  --sidebar-ring: oklch(0.474 0.223 21.5);
}
```

Replace the `.dark { ... }` block with:

```css
.dark {
  --background: oklch(0.145 0 0);
  --foreground: oklch(0.985 0 0);
  --card: oklch(0.205 0 0);
  --card-foreground: oklch(0.985 0 0);
  --popover: oklch(0.205 0 0);
  --popover-foreground: oklch(0.985 0 0);
  --primary: oklch(0.474 0.223 21.5);
  --primary-foreground: oklch(1 0 0);
  --secondary: oklch(0.23 0 0);
  --secondary-foreground: oklch(0.985 0 0);
  --muted: oklch(0.23 0 0);
  --muted-foreground: oklch(0.6 0 0);
  --accent: oklch(0.23 0 0);
  --accent-foreground: oklch(0.985 0 0);
  --destructive: oklch(0.704 0.191 22.216);
  --border: oklch(1 0 0 / 8%);
  --input: oklch(1 0 0 / 10%);
  --ring: oklch(0.474 0.223 21.5);
  --chart-1: oklch(0.474 0.223 21.5);
  --chart-2: oklch(0.556 0 0);
  --chart-3: oklch(0.439 0 0);
  --chart-4: oklch(0.371 0 0);
  --chart-5: oklch(0.269 0 0);
  --sidebar: oklch(0.205 0 0);
  --sidebar-foreground: oklch(0.985 0 0);
  --sidebar-primary: oklch(0.474 0.223 21.5);
  --sidebar-primary-foreground: oklch(1 0 0);
  --sidebar-accent: oklch(0.23 0 0);
  --sidebar-accent-foreground: oklch(0.985 0 0);
  --sidebar-border: oklch(1 0 0 / 8%);
  --sidebar-ring: oklch(0.474 0.223 21.5);
}
```

- [ ] **Step 2: Verify in browser**

Open http://localhost:3000 — кнопки и акценты должны быть алыми (#E8273A). Переключи тему (тёмная/светлая) и проверь что цвета меняются корректно.

Expected in dark mode: тёмный фон `#111111`, алые кнопки.
Expected in light mode: светлый фон `#F9F9F9`, алые кнопки.
