// api/src/lib/shop/alert.ts — a new prize order pings the admins in Telegram (login bot). Never throws: the order is already paid.
import { prisma } from "../prisma";
import { sendTelegram, type Message } from "../notify/telegram";
import { frontendBase } from "../notify/texts";
import { itemById } from "./catalog";

type OrderForAlert = {
  id: string; itemId: string; price: number; details: string | null;
  user: { nickname: string | null; email: string | null; telegramUsername: string | null };
};

export function orderAlertMessage(o: OrderForAlert): Message {
  const who = [o.user.nickname, o.user.email, o.user.telegramUsername ? `@${o.user.telegramUsername}` : null].filter(Boolean).join(" · ");
  const lines = [
    `${o.price.toLocaleString("ru-RU").replace(/\s/g, " ")} очков`,
    who || "без имени",
    o.details ? `«${o.details}»` : null,
    `Выдать: nr-admin shop done ${o.id} --note '…'`,
  ].filter(Boolean);
  return { title: `Новый заказ: ${itemById(o.itemId)?.title ?? o.itemId}`, body: lines.join("\n"), url: frontendBase() };
}

export async function alertNewOrder(orderId: string): Promise<void> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return;
  try {
    const [order, admins] = await Promise.all([
      prisma.shopOrder.findUnique({
        where: { id: orderId },
        select: { id: true, itemId: true, price: true, details: true, user: { select: { nickname: true, email: true, telegramUsername: true } } },
      }),
      prisma.user.findMany({ where: { role: "ADMIN", telegramId: { not: null } }, select: { telegramId: true } }),
    ]);
    if (!order) return;
    const m = orderAlertMessage(order);
    for (const a of admins) await sendTelegram(token, a.telegramId!, m);
  } catch (e) {
    console.warn("[shop] order alert failed:", e instanceof Error ? e.message : e);
  }
}
