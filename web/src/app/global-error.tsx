"use client";

import { useEffect } from "react";

/**
 * Last-resort boundary: an error in the locale layout itself (where `[locale]/error.tsx` cannot
 * catch it). It replaces the root layout, so it brings its own <html>/<body> and inline styles, and
 * cannot rely on next-intl — the text is hardcoded in both languages.
 */
export default function GlobalError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="ru">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 16,
          fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
          background: "#0b0b0c",
          color: "#f4f4f5",
          textAlign: "center",
        }}
      >
        <title>PokerLife</title>
        <main style={{ maxWidth: 480 }}>
          <h1 style={{ fontSize: 28, lineHeight: 1.2, margin: "0 0 12px" }}>Что-то пошло не так</h1>
          <p style={{ margin: "0 0 4px", color: "#a1a1aa" }}>Попробуйте обновить страницу через минуту.</p>
          <h2 style={{ fontSize: 20, lineHeight: 1.2, margin: "24px 0 12px" }}>Something went wrong</h2>
          <p style={{ margin: 0, color: "#a1a1aa" }}>Please try again in a minute.</p>
          <div style={{ marginTop: 28, display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => unstable_retry()}
              style={{
                padding: "10px 20px",
                borderRadius: 999,
                border: 0,
                background: "#f4f4f5",
                color: "#0b0b0c",
                font: "inherit",
                cursor: "pointer",
              }}
            >
              Повторить / Retry
            </button>
            {/* A plain <a>: a full reload, since the app shell itself failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages -- client navigation would reuse the broken shell */}
            <a
              href="/"
              style={{ padding: "10px 20px", borderRadius: 999, border: "1px solid #3f3f46", color: "inherit", textDecoration: "none" }}
            >
              На главную / Home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
