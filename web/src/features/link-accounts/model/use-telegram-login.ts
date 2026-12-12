"use client";

import { useEffect, useState } from "react";
import { loadTelegramLogin, loginApi, telegramAuthResult } from "../lib/telegram-login";
import type { TelegramWidgetUser } from "./telegram-user";

/**
 * Our own Telegram button: `ready` once telegram-widget.js is loaded (the popup must open synchronously in the
 * click, or browsers block it); `open(onAuth)` shows the oauth.telegram.org popup and passes the signed user,
 * or null when the visitor closed it.
 */
export const useTelegramLogin = (botId: string | null) => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!botId) return;
    let alive = true;
    loadTelegramLogin().then(
      () => alive && setReady(true),
      () => undefined, // stays disabled; Telegram is unreachable
    );
    return () => {
      alive = false;
    };
  }, [botId]);

  const open = (onAuth: (user: TelegramWidgetUser | null) => void) => {
    if (!botId) return;
    // synchronously inside the click: Safari blocks a popup opened after an await
    loginApi()?.auth({ bot_id: botId, request_access: "write" }, (user) => onAuth(telegramAuthResult(user)));
  };

  return { ready: ready && !!botId, open };
};
