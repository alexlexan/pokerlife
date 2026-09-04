import "dotenv/config";
import fs from "fs";
import path from "path";
import * as cheerio from "cheerio";

const API_URL = process.env.API_URL ?? "http://localhost:4000";
const SYNC_SECRET = process.env.SYNC_SECRET!;
const IMPORT_DIR = path.resolve(__dirname, "../../import/events");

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

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[€$£+]/g, "")
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 70);
}

function parseFestivalYear(dateText: string): number | null {
  const m = dateText.match(/\b(20\d{2})\b/);
  return m ? parseInt(m[1]) : null;
}

function parseTournamentDates(
  startRaw: string,
  endRaw: string | null,
  year: number
): { startDate: string | null; endDate: string | null } {
  const clean = (s: string) =>
    s.replace(/\b(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\b/g, "")
      .replace(/\s*-\s*$/, "")
      .trim();

  const cleanStart = clean(startRaw);
  const cleanEnd = endRaw ? clean(endRaw) : null;

  const toISO = (d: Date) => (isNaN(d.getTime()) ? null : d.toISOString());

  if (!cleanEnd) {
    const d = new Date(`${cleanStart} ${year}`);
    const iso = toISO(d);
    return { startDate: iso, endDate: iso };
  }

  const endDate = new Date(`${cleanEnd} ${year}`);
  const hasMonth = /[A-Za-z]/.test(cleanStart);
  let startDate: Date;
  if (hasMonth) {
    startDate = new Date(`${cleanStart} ${year}`);
  } else {
    const month = cleanEnd.match(/[A-Za-z]+/)?.[0] ?? "";
    startDate = new Date(`${cleanStart} ${month} ${year}`);
  }

  return { startDate: toISO(startDate), endDate: toISO(endDate) };
}

function parseEventStatus(
  startDate: string | null,
  endDate: string | null
): "UPCOMING" | "ONGOING" | "FINISHED" {
  const now = new Date();
  const start = startDate ? new Date(startDate) : null;
  const end = endDate ? new Date(endDate) : null;

  if (end && end < now) return "FINISHED";
  if (start && start <= now && (!end || end >= now)) return "ONGOING";
  return "UPCOMING";
}

function parseBuyIn(name: string): { buyIn: number | null; currency: string } {
  const m = name.match(/[€$£]\s*([\d,]+)\s*\+/);
  if (!m) return { buyIn: null, currency: "USD" };
  const currency = name.includes("€") ? "EUR" : name.includes("£") ? "GBP" : "USD";
  return { buyIn: parseFloat(m[1].replace(/,/g, "")), currency };
}

function parseFestivalHtml(html: string, filename: string) {
  const $ = cheerio.load(html);

  // Festival ID from canonical URL
  const canonical = $('link[rel="canonical"]').attr("href") ?? "";
  const idMatch = canonical.match(/n=(\d+)/);
  const festivalId = idMatch ? idMatch[1] : slugify(filename.replace(/\.html?$/, ""));

  // Festival name
  const nameRaw = $("h1").first().text().trim();
  const festivalName = nameRaw || filename.replace(/\.html?$/, "");

  // Country
  const countryEl = $(".content-meta .flag-small").first();
  const country = countryEl.attr("title") ?? null;

  // Venue
  const venue = $(".header-image__venue").text().trim() || null;

  // Festival dates — to extract the year
  const festivalDateText = $(".header-image__date").text().trim();
  const year = parseFestivalYear(festivalDateText) ?? new Date().getFullYear();

  // Series
  const seriesText = $(".header-image__circuits a").first().text().trim();
  const seriesMatch = seriesText.match(/^([A-Z]+\s?[A-Za-z]*)\s/);
  const series = seriesMatch ? seriesMatch[1].trim() : null;

  // Schedule
  const events: Array<{
    slug: string;
    nameEn: string;
    startDate: string | null;
    endDate: string | null;
    buyIn: number | null;
    currency: string;
    status: "UPCOMING" | "ONGOING" | "FINISHED";
  }> = [];

  $("table.table--festival-schedule tr").each((i, row) => {
    const $row = $(row);

    const startRaw = $row.find("td.date span.start").text().trim();
    const endRaw = $row.find("td.date span.end").text().trim() || null;
    const nameEn = $row.find("td.name").text().trim().replace(/\s+/g, " ");

    if (!nameEn || !startRaw) return;

    const { startDate, endDate } = parseTournamentDates(startRaw, endRaw, year);
    const { buyIn, currency } = parseBuyIn(nameEn);
    const status = parseEventStatus(startDate, endDate);

    const slug = `f${festivalId}-${slugify(nameEn).slice(0, 60)}`;

    events.push({ slug, nameEn, startDate, endDate, buyIn, currency, status });
  });

  // Festival-level status from dates
  const festDateText = $(".header-image__date").text().trim();
  const festStartMatch = festDateText.match(/(\d+)\s+([A-Za-z]+)/);
  const festEndMatch = festDateText.match(/(\d+)\s+([A-Za-z]+)\s+(\d{4})\s*$/);
  const festStart = festStartMatch
    ? new Date(`${festStartMatch[1]} ${festStartMatch[2]} ${year}`).toISOString()
    : null;
  const festEnd = festEndMatch
    ? new Date(`${festEndMatch[1]} ${festEndMatch[2]} ${festEndMatch[3]}`).toISOString()
    : null;
  const festStatus = parseEventStatus(festStart, festEnd);

  const festivalSlug = `festival-${festivalId}`;

  return {
    festival: {
      slug: festivalSlug,
      nameEn: festivalName,
      series,
      location: venue,
      country,
      startDate: festStart,
      endDate: festEnd,
      status: festStatus,
    },
    events,
  };
}

async function main() {
  const files = fs
    .readdirSync(IMPORT_DIR)
    .filter((f) => f.endsWith(".html") || f.endsWith(".htm"));

  if (files.length === 0) {
    console.log("[import:events] No HTML files found in parser/import/events/");
    console.log("[import:events] Save a HendonMob festival page as {name}.html and drop it there.");
    return;
  }

  console.log(`[import:events] Found ${files.length} file(s): ${files.join(", ")}`);

  for (const file of files) {
    const html = fs.readFileSync(path.join(IMPORT_DIR, file), "utf-8");
    const { festival, events } = parseFestivalHtml(html, file);

    console.log(`\n[import:events] Festival: ${festival.nameEn}`);
    console.log(`[import:events]   Country: ${festival.country ?? "—"} | Venue: ${festival.location ?? "—"}`);
    console.log(`[import:events]   Status: ${festival.status} | Tournaments: ${events.length}`);

    if (events.length === 0) {
      console.warn("[import:events]   No schedule found, skipping.");
      continue;
    }

    const result = await post("/festivals/sync", { festival, events }) as { festivalId: string; upserted: number };
    console.log(`[import:events]   ✓ Festival upserted (id=${result.festivalId}), ${result.upserted} tournament(s) upserted`);
  }

  console.log("\n[import:events] Done.");
}

main().catch(console.error);
