import "dotenv/config";
import fs from "fs";
import path from "path";
import * as cheerio from "cheerio";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;
const IMPORT_DIR = path.resolve(__dirname, "../../import/players");

async function post(endpoint: string, body: unknown) {
  const res = await fetch(`${API_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-sync-secret": SYNC_SECRET,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API ${endpoint} → ${res.status}: ${text}`);
  }
  return res.json();
}

function extractId(filename: string, html: string): string | null {
  // Try filename first (e.g. "567594.html")
  const fromFile = filename.match(/(\d{4,})/);
  if (fromFile) return fromFile[1];
  // Fall back to first n=XXXXX in the HTML
  const fromHtml = html.match(/[?&]n=(\d+)/);
  return fromHtml ? fromHtml[1] : null;
}

function parsePrize(text: string): { prize: number | null; currency: string } {
  if (!text) return { prize: null, currency: "USD" };
  const currency = text.includes("€") ? "EUR" : text.includes("£") ? "GBP" : "USD";
  const num = parseFloat(text.replace(/[^\d.]/g, ""));
  return { prize: isNaN(num) ? null : num, currency };
}

function parseDateSafe(text: string): string | null {
  if (!text) return null;
  const d = new Date(text);
  return isNaN(d.getTime()) ? null : d.toISOString();
}

function extractSeries(name: string): string | null {
  const series = ["WSOP", "EPT", "WPT", "APT", "BSOP", "PPC", "MILLIONS"];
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
    kazakhstan: "🇰🇿", belarus: "🇧🇾", latvia: "🇱🇻",
    poland: "🇵🇱", sweden: "🇸🇪", finland: "🇫🇮", norway: "🇳🇴",
    denmark: "🇩🇰", netherlands: "🇳🇱", austria: "🇦🇹", spain: "🇪🇸",
    italy: "🇮🇹", romania: "🇷🇴", czech: "🇨🇿", hungary: "🇭🇺",
    georgia: "🇬🇪", armenia: "🇦🇲", moldova: "🇲🇩", estonia: "🇪🇪",
    lithuania: "🇱🇹", slovakia: "🇸🇰", bulgaria: "🇧🇬", croatia: "🇭🇷",
    serbia: "🇷🇸", israel: "🇮🇱", turkey: "🇹🇷", china: "🇨🇳",
    japan: "🇯🇵", "south korea": "🇰🇷", mexico: "🇲🇽", argentina: "🇦🇷",
  };
  return map[country.toLowerCase()] ?? null;
}

function parseHtml(html: string, hendonmobId: string) {
  const $ = cheerio.load(html);

  // ── Profile ──────────────────────────────────────────────────────────────
  const rawName =
    $("h1.player-name").first().text().trim() ||
    $(".player-header h1").first().text().trim() ||
    $("h1").first().text().trim();
  // Strip country/extra lines — take the last non-empty line
  const nameEn = rawName
    .split(/\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .pop() ?? rawName.trim();

  const countryEl = $(".player-country, .flag-icon, [class*='country']").first();
  // Also try: first line of h1 often contains country on HendonMob
  const countryFromH1 = rawName.split(/\n/).map((s) => s.trim()).filter(Boolean)[0];
  const country =
    countryEl.attr("title") ||
    countryEl.attr("alt") ||
    countryEl.text().trim() ||
    (countryFromH1 && countryFromH1 !== nameEn ? countryFromH1 : null) ||
    null;

  const photoSrc =
    $(".player-photo img, .player-image img, [class*='photo'] img, [class*='avatar'] img")
      .first()
      .attr("src") ?? null;
  const photoUrl = photoSrc
    ? photoSrc.startsWith("http")
      ? photoSrc
      : `https://pokerdb.thehendonmob.com${photoSrc}`
    : null;

  // Total live earnings — try multiple patterns
  const bodyText = $("body").text();
  const earningsPatterns = [
    /total live earnings[:\s]*\$?([\d,]+)/i,
    /live earnings[:\s]*\$?([\d,]+)/i,
    /\$\s*([\d,]+)\s*total/i,
  ];
  let totalLive: number | null = null;
  for (const pattern of earningsPatterns) {
    const m = bodyText.match(pattern);
    if (m) {
      totalLive = parseFloat(m[1].replace(/,/g, ""));
      break;
    }
  }

  // ── Results ───────────────────────────────────────────────────────────────
  const results: Array<{
    hendonmobId: string;
    position: number | null;
    prize: number | null;
    currency: string;
    date: string | null;
    country: string | null;
    tournamentName: string;
    seriesName: string | null;
  }> = [];

  $("table.table--player-results tr.row0, table.table--player-results tr.row1").each((_, row) => {
    const $row = $(row);

    const dateText = $row.find("td.date").text().trim();
    const date = parseDateSafe(dateText);

    // Skip results before 2020
    if (date && new Date(date).getFullYear() < 2020) return;
    // Skip if no date at all
    if (!dateText) return;

    // Tournament: link to event.php
    const tournamentName = $row
      .find('td.event_name a[href*="event.php"]')
      .first()
      .text()
      .trim();
    if (!tournamentName) return;

    // Country: 3-letter code from flag CSS class e.g. "flag-small-mne" → "MNE"
    const flagClass = $row.find("td.venue_flag span").attr("class") ?? "";
    const flagMatch = flagClass.match(/flag-small-([a-z]{2,3})/);
    const country = flagMatch ? flagMatch[1].toUpperCase() : null;

    // Series: text after <br> in event_name (strip HTML, take second line)
    const eventHtml = $row.find("td.event_name").html() ?? "";
    const afterBr = eventHtml.split("<br>")[1] ?? "";
    const seriesRaw = afterBr.replace(/<[^>]+>/g, "").trim().split(",")[0].trim();
    const seriesName = seriesRaw || extractSeries(tournamentName);

    // Position: "9th" → 9
    const placeText = $row.find("td.place").text().trim();
    const position = parseInt(placeText.replace(/[^\d]/g, "")) || null;

    // Prize: second td.currency
    const currencyCells = $row.find("td.currency");
    const prizeText = currencyCells.eq(1).text().replace(/\u00a0/g, "").trim();
    const { prize, currency } = parsePrize(prizeText);

    results.push({
      hendonmobId,
      position,
      prize,
      currency,
      date,
      country,
      tournamentName,
      seriesName,
    });
  });

  return {
    profile: {
      hendonmobId,
      hendonmobUrl: `https://pokerdb.thehendonmob.com/player.php?a=p&n=${hendonmobId}`,
      nameEn: nameEn || `Player #${hendonmobId}`,
      country: country || null,
      flagEmoji: countryToFlag(country),
      photoUrl,
      totalLive,
    },
    results,
  };
}

async function main() {
  const files = fs
    .readdirSync(IMPORT_DIR)
    .filter((f) => f.endsWith(".html") || f.endsWith(".htm"));

  if (files.length === 0) {
    console.log("[import] No HTML files found in parser/import/players/");
    console.log("[import] Save a HendonMob player page as {id}.html and drop it there.");
    return;
  }

  console.log(`[import] Found ${files.length} file(s): ${files.join(", ")}`);

  for (const file of files) {
    const html = fs.readFileSync(path.join(IMPORT_DIR, file), "utf-8");
    const hendonmobId = extractId(file, html);
    if (!hendonmobId) {
      console.warn(`[import] Skipping ${file} — could not extract player ID`);
      continue;
    }

    console.log(`\n[import] Processing ${file} (id=${hendonmobId})...`);
    const { profile, results } = parseHtml(html, hendonmobId);

    console.log(`[import]   Name: ${profile.nameEn}`);
    console.log(`[import]   Country: ${profile.country ?? "—"} ${profile.flagEmoji ?? ""}`);
    console.log(`[import]   Total live: ${profile.totalLive != null ? `$${profile.totalLive.toLocaleString()}` : "—"}`);
    console.log(`[import]   Results found: ${results.length}`);

    // Push profile
    await post("/players/scrape", profile);
    console.log(`[import]   ✓ Profile upserted`);

    // Push results
    if (results.length > 0) {
      await post("/players/scrape/results", { hendonmobId, results });
      console.log(`[import]   ✓ ${results.length} results upserted`);
    }
  }

  console.log("\n[import] Done.");
}

main().catch(console.error);
