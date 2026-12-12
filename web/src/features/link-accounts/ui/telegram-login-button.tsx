"use client";

import { useEffect, useRef } from "react";
import type { TelegramWidgetUser } from "../model/telegram-user";

type TelegramLoginButtonProps = {
  /** Bot username without @ (TELEGRAM_BOT_USERNAME); its domain is set in BotFather (/setdomain). */
  bot: string;
  /** Sign-in page: NextAuth signIn("telegram"); /me: link the account. */
  onAuth: (user: TelegramWidgetUser) => void;
  size?: "small" | "medium" | "large";
  className?: string;
};

/** The widget calls a global function by name (data-onauth); one per mounted button. */
type Callbacks = Record<string, ((user: TelegramWidgetUser) => void) | undefined>;
const callbacks = () => window as unknown as Callbacks;

let seq = 0;

/**
 * Telegram Login Widget: Telegram's script renders its own button (an iframe from oauth.telegram.org) and calls
 * a global callback with the signed user data. CSP allows telegram.org scripts and oauth.telegram.org frames
 * (next.config.ts).
 */
export const TelegramLoginButton = ({ bot, onAuth, size = "medium", className }: TelegramLoginButtonProps) => {
  const box = useRef<HTMLDivElement>(null);
  const handler = useRef(onAuth);
  useEffect(() => {
    handler.current = onAuth;
  }, [onAuth]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const name = `__plTgAuth${++seq}`;
    callbacks()[name] = (user) => handler.current(user);
    const script = document.createElement("script");
    script.async = true;
    script.src = "https://telegram.org/js/telegram-widget.js?22";
    script.dataset.telegramLogin = bot;
    script.dataset.size = size;
    script.dataset.radius = "999";
    script.dataset.userpic = "false";
    script.dataset.requestAccess = "write";
    script.dataset.onauth = `${name}(user)`;
    el.appendChild(script);
    return () => {
      el.replaceChildren();
      delete callbacks()[name];
    };
  }, [bot, size]);

  return <div ref={box} className={className} />;
};
