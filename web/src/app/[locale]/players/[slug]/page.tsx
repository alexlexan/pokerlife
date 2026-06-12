"use client";

import { useLocale, useTranslations } from "next-intl";
import { usePlayer } from "@/hooks/use-players";
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { ChevronLeft, ExternalLink } from "lucide-react";
import { use } from "react";

const USD = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default function PlayerPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const locale = useLocale();
  const { data: player, isLoading } = usePlayer(slug);

  if (isLoading) return <PlayerSkeleton />;
  if (!player) return <div className="container mx-auto px-4 py-16 text-center text-muted-foreground">Player not found</div>;

  const name = locale === "ru" && player.nameRu ? player.nameRu : player.nameEn;
  const bio = locale === "ru" && player.bioRu ? player.bioRu : player.bio;

  const totalCashes = player.results.filter((r) => r.prize).length;
  const bestResult = player.results.reduce<number | null>((best, r) => {
    if (!r.prize) return best;
    return best === null || r.prize > best ? r.prize : best;
  }, null);

  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl">
      {/* Back */}
      <Link href="/players" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6 transition-colors">
        <ChevronLeft className="w-4 h-4" />
        {locale === "ru" ? "Все игроки" : "All players"}
      </Link>

      {/* Hero */}
      <div className="flex flex-col sm:flex-row gap-6 mb-10">
        <div className="relative w-24 h-24 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-muted shrink-0">
          {player.photoUrl ? (
            <Image src={player.photoUrl} alt={name} fill className="object-cover" sizes="128px" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-4xl font-bold text-muted-foreground">
              {name[0]}
            </div>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-bold">
            {player.flagEmoji && <span className="mr-2">{player.flagEmoji}</span>}
            {name}
          </h1>
          {player.country && <p className="text-muted-foreground">{player.country}</p>}
          {bio && <p className="text-sm text-muted-foreground max-w-lg mt-1">{bio}</p>}

          {/* Social links */}
          <div className="flex gap-3 mt-2 flex-wrap">
            {player.tgChannel && (
              <a href={`https://t.me/${player.tgChannel}`} target="_blank" rel="noopener noreferrer"
                className="text-xs px-3 py-1 rounded-full border hover:bg-accent transition-colors flex items-center gap-1">
                Telegram <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {player.twitchChannel && (
              <a href={`https://twitch.tv/${player.twitchChannel}`} target="_blank" rel="noopener noreferrer"
                className="text-xs px-3 py-1 rounded-full border hover:bg-accent transition-colors flex items-center gap-1">
                Twitch <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {player.youtubeChannel && (
              <a href={player.youtubeChannel} target="_blank" rel="noopener noreferrer"
                className="text-xs px-3 py-1 rounded-full border hover:bg-accent transition-colors flex items-center gap-1">
                YouTube <ExternalLink className="w-3 h-3" />
              </a>
            )}
            {player.hendonmobId && (
              <a href={`https://pokerdb.thehendonmob.com/player.php?a=p&n=${player.hendonmobId}`}
                target="_blank" rel="noopener noreferrer"
                className="text-xs px-3 py-1 rounded-full border hover:bg-accent transition-colors flex items-center gap-1">
                HendonMob <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-10">
        <StatCard
          label={locale === "ru" ? "Призовые Live" : "Live Earnings"}
          value={player.totalLive ? USD.format(player.totalLive) : "—"}
        />
        <StatCard
          label={locale === "ru" ? "Лучший результат" : "Best result"}
          value={bestResult ? USD.format(bestResult) : "—"}
        />
        <StatCard
          label={locale === "ru" ? "Попаданий в призы" : "Cashes"}
          value={totalCashes > 0 ? String(totalCashes) : "—"}
        />
      </div>

      {/* Results table */}
      {player.results.length > 0 && (
        <section className="mb-10">
          <h2 className="text-xl font-semibold mb-4">
            {locale === "ru" ? "Результаты турниров" : "Tournament Results"}
          </h2>
          <div className="rounded-xl border overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">
                      {locale === "ru" ? "Дата" : "Date"}
                    </th>
                    <th className="px-4 py-2 text-left font-medium text-muted-foreground">
                      {locale === "ru" ? "Турнир" : "Tournament"}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {locale === "ru" ? "Место" : "Place"}
                    </th>
                    <th className="px-4 py-2 text-right font-medium text-muted-foreground">
                      {locale === "ru" ? "Приз" : "Prize"}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {player.results.map((r) => (
                    <tr key={r.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-4 py-2 text-muted-foreground whitespace-nowrap">
                        {r.date ? new Date(r.date).toLocaleDateString(locale === "ru" ? "ru-RU" : "en-US", { year: "numeric", month: "short" }) : "—"}
                      </td>
                      <td className="px-4 py-2">
                        <span className="font-medium">{r.tournamentName}</span>
                        {r.seriesName && (
                          <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                            {r.seriesName}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-2 text-right">
                        {r.position ? (
                          <span className={r.position <= 3 ? "font-bold text-amber-500" : ""}>
                            #{r.position}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-2 text-right font-medium text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        {r.prize ? `${r.currency === "USD" ? "$" : r.currency === "EUR" ? "€" : "£"}${r.prize.toLocaleString()}` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Posts */}
      {player.posts.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold mb-4">
            {locale === "ru" ? "Посты" : "Posts"}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {player.posts.map((post) => (
              <div key={post.id} className="rounded-xl border bg-card p-4">
                <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground mb-2 inline-block">
                  {post.category}
                </span>
                {post.text && <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{post.text}</p>}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-xs text-muted-foreground mb-1">{label}</p>
      <p className="text-xl font-bold">{value}</p>
    </div>
  );
}

function PlayerSkeleton() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-5xl animate-pulse">
      <div className="flex gap-6 mb-10">
        <div className="w-32 h-32 rounded-2xl bg-muted shrink-0" />
        <div className="flex flex-col gap-3 flex-1">
          <div className="h-8 w-48 rounded bg-muted" />
          <div className="h-4 w-24 rounded bg-muted" />
          <div className="h-4 w-64 rounded bg-muted" />
        </div>
      </div>
      <div className="grid grid-cols-3 gap-4 mb-10">
        {[0, 1, 2].map((i) => <div key={i} className="h-20 rounded-xl bg-muted" />)}
      </div>
    </div>
  );
}
