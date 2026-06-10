import axios from "axios";
import * as cheerio from "cheerio";

const BASE = "https://pokerdb.thehendonmob.com";
const DELAY_MS = 1500; // be respectful of the server

const http = axios.create({
  baseURL: BASE,
  timeout: 15000,
  headers: {
    "User-Agent":
      "Mozilla/5.0 (compatible; PokerLifeBot/1.0; +https://pokerlife.ru)",
  },
});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ─── Types ───────────────────────────────────────────────────────────────────

export interface HendonPlayer {
  hendonmobId: string;
  hendonmobUrl: string;
  nameEn: string;
  country: string | null;
  flagEmoji: string | null;
  photoUrl: string | null;
  totalLive: number | null;
}

export interface HendonResult {
  hendonmobId: string;
  position: number | null;
  prize: number | null;
  currency: string;
  date: Date | null;
  tournamentName: string;
  seriesName: string | null;
}

// ─── Player profile ───────────────────────────────────────────────────────────

export async function scrapePlayerProfile(hendonmobId: string): Promise<HendonPlayer | null> {
  try {
    const { data: html } = await http.get(`/player.php?a=p&n=${hendonmobId}`);
    const $ = cheerio.load(html);

    const nameEn = $("h1.player-name, .player-header h1, h1").first().text().trim();
    if (!nameEn) return null;

    // Country from flag image alt or text
    const countryEl = $(".player-country, .flag-icon").first();
    const country = countryEl.attr("title") ?? countryEl.text().trim() ?? null;
    const flagEmoji = countryToFlag(country);

    // Photo
    const photoSrc = $(".player-photo img, .player-image img").first().attr("src");
    const photoUrl = photoSrc ? (photoSrc.startsWith("http") ? photoSrc : `${BASE}${photoSrc}`) : null;

    // Total live earnings — look for "$X,XXX,XXX" pattern
    const earningsText = $("body").text();
    const earningsMatch = earningsText.match(/total live earnings[:\s]*\$?([\d,]+)/i);
    const totalLive = earningsMatch ? parseFloat(earningsMatch[1].replace(/,/g, "")) : null;

    return {
      hendonmobId,
      hendonmobUrl: `${BASE}/player.php?a=p&n=${hendonmobId}`,
      nameEn,
      country,
      flagEmoji,
      photoUrl,
      totalLive,
    };
  } catch (err) {
    console.error(`[hendonmob] Failed to scrape player ${hendonmobId}:`, err);
    return null;
  }
}

// ─── Player results ───────────────────────────────────────────────────────────

export async function scrapePlayerResults(hendonmobId: string, maxPages = 5): Promise<HendonResult[]> {
  const results: HendonResult[] = [];

  for (let page = 1; page <= maxPages; page++) {
    try {
      const { data: html } = await http.get(
        `/player.php?a=r&n=${hendonmobId}&p=${page}`
      );
      const $ = cheerio.load(html);

      // Results are in a table — look for rows with tournament data
      const rows = $("table.results-table tr, table tr").filter((_, el) => {
        return $(el).find("td").length >= 4;
      });

      if (rows.length === 0) break; // no more pages

      rows.each((_, row) => {
        const cells = $(row).find("td");
        if (cells.length < 4) return;

        const dateText = cells.eq(0).text().trim();
        const posText = cells.eq(1).text().trim();
        const tournamentName = cells.eq(2).text().trim();
        const prizeText = cells.eq(3).text().trim();

        const date = parseDateSafe(dateText);
        const position = parseInt(posText.replace(/[^\d]/g, "")) || null;
        const { prize, currency } = parsePrize(prizeText);
        const seriesName = extractSeries(tournamentName);

        if (!tournamentName) return;

        results.push({
          hendonmobId,
          position,
          prize,
          currency,
          date,
          tournamentName,
          seriesName,
        });
      });

      await sleep(DELAY_MS);
    } catch {
      break;
    }
  }

  return results;
}

// ─── Search for a player by name ─────────────────────────────────────────────

export async function searchPlayer(name: string): Promise<Array<{ id: string; name: string; country: string | null }>> {
  try {
    const { data: html } = await http.get(
      `/player.php?a=s&q=${encodeURIComponent(name)}`
    );
    const $ = cheerio.load(html);

    const players: Array<{ id: string; name: string; country: string | null }> = [];

    // Search result links typically: /player.php?a=p&n=XXXXX
    $("a[href*='a=p&n=']").each((_, el) => {
      const href = $(el).attr("href") ?? "";
      const idMatch = href.match(/n=(\d+)/);
      if (!idMatch) return;

      players.push({
        id: idMatch[1],
        name: $(el).text().trim(),
        country: null,
      });
    });

    return players.slice(0, 10);
  } catch {
    return [];
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function parseDateSafe(text: string): Date | null {
  if (!text) return null;
  // Formats: "Jan 2024", "2024-01-15", "15/01/2024"
  const d = new Date(text);
  return isNaN(d.getTime()) ? null : d;
}

function parsePrize(text: string): { prize: number | null; currency: string } {
  if (!text) return { prize: null, currency: "USD" };
  const currency = text.includes("€") ? "EUR" : text.includes("£") ? "GBP" : "USD";
  const num = parseFloat(text.replace(/[^\d.]/g, ""));
  return { prize: isNaN(num) ? null : num, currency };
}

function extractSeries(name: string): string | null {
  const series = ["WSOP", "EPT", "WPT", "APT", "BSOP", "GPI", "PPC", "MILLIONS"];
  for (const s of series) {
    if (name.toUpperCase().includes(s)) return s;
  }
  return null;
}

function countryToFlag(country: string | null): string | null {
  if (!country) return null;
  const map: Record<string, string> = {
    russia: "🇷🇺", "united states": "🇺🇸", ukraine: "🇺🇦",
    germany: "🇩🇪", france: "🇫🇷", "united kingdom": "🇬🇧",
    canada: "🇨🇦", australia: "🇦🇺", brazil: "🇧🇷",
  };
  return map[country.toLowerCase()] ?? null;
}
