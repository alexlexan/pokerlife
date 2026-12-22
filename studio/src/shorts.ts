import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [command, project, ...args] = process.argv.slice(2);
const triton = args.includes("--triton");
const ids = args.filter((arg) => arg !== "--triton");
if (!project || !["scan", "render"].includes(command)) {
  throw Error(
    "node studio/src/shorts.ts scan|render studio/work/<slug> [--triton] [id ...]",
  );
}
const read = (path: string) =>
  JSON.parse(readFileSync(join(project, path), "utf8"));
const outputs = read("manifest.json").ingest.outputs;
const directory = join(project, "shorts");
mkdirSync(directory, { recursive: true });

type Hand = {
  from: string;
  to: string;
  screen: string;
  action?: string[];
  showdown?: string;
};
type Line = { startMs: number; endMs: number; ru: string; en: string };
type Clip = { id: string; start: number; end: number };

function seconds(time: string) {
  if (!/^\d+:[0-5]\d:[0-5]\d$/.test(time)) throw Error(`Invalid time: ${time}`);
  return time
    .split(":")
    .reduce((total, value) => total * 60 + Number(value), 0);
}

function scan() {
  if (read("en/events.json").sourceSha256 !== outputs.source.sha256)
    throw Error("Stale screen events");
  const lines: Line[] = read("en/script.json").lines;
  const parts = readdirSync(join(project, "en"))
    .filter((name) => /^part\d+$/.test(name))
    .sort();
  const screens: Hand[] = parts.flatMap((part) =>
    read(`en/${part}/table.json`),
  );
  screens.sort((left, right) => seconds(left.from) - seconds(right.from));
  const clips = screens.flatMap((hand, index) => {
    if (hand.screen !== "hand") return [];
    const from = seconds(hand.from);
    const end = Math.min(
      seconds(hand.to) + 1,
      screens[index + 1] ? seconds(screens[index + 1].from) : Infinity,
    );
    if (end <= from) return [];
    const speech = lines.filter(
      (line) => line.startMs < end * 1000 && line.endMs > from * 1000,
    );
    const text = speech.map((line) => `${line.ru} ${line.en}`).join(" ");
    const action = hand.action?.join(" ") ?? "";
    const reasons = [];
    if (
      /переех|переезд|б[еэ]д[ -]?бит|доехал|bad beat|suck.?out|sucked out|one.outer|two.outer/i.test(
        text,
      )
    )
      reasons.push("runout");
    if (
      /блеф|блефф|bluff/i.test(text) &&
      /bet|rais|shov|jam|all.in|став|рейз/i.test(action)
    )
      reasons.push("bluff");
    if (hand.showdown && /all[ -]?in|shov|jam|олл.?ин|пуш/i.test(action))
      reasons.push("all-in showdown");
    if (!reasons.length) return [];
    const fold = hand.action?.findLast((value) => /fold/i.test(value));
    const foldTime = fold?.match(/^\d+:\d\d:\d\d/)?.[0];
    const bluff =
      foldTime &&
      speech.find(
        (line) =>
          Math.abs(line.startMs / 1000 - seconds(foldTime)) < 6 &&
          /бл[еи]ф.{0,30}(срабатыва|прош[её]л|удался)/i.test(line.ru),
      );
    const upset =
      hand.showdown &&
      speech.find((line) =>
        /\d+\s*%.{0,45}не (сыграли|устояли)/i.test(line.ru),
      );
    const priority = bluff ? "bluff-fold" : upset ? "favorite-lost" : null;
    const finish = bluff
      ? bluff.endMs / 1000
      : upset
        ? (speech[speech.indexOf(upset) + 1] ?? upset).endMs / 1000
        : end;
    const target = upset ? Math.max(from, finish - 32) : from;
    const first = speech.find((line) => line.endMs / 1000 > target);
    const start = Math.max(
      0,
      finish - 59,
      first && first.startMs / 1000 >= target - 2
        ? first.startMs / 1000
        : target,
    );
    return [
      {
        id: hand.from.replaceAll(":", "-"),
        start,
        end,
        reasons,
        hand,
        speech: speech.map(({ startMs, endMs, ru }) => ({
          startMs,
          endMs,
          ru,
        })),
      },
    ];
  });
  writeFileSync(
    join(directory, "candidates.json"),
    JSON.stringify({ source: outputs.source.sha256, clips }, null, 2),
  );
  console.log(
    `${screens.filter((hand) => hand.screen === "hand").length} hand segments, ${clips.length} candidates`,
  );
  clips.sort(
    (left, right) =>
      Number(Boolean(right.priority)) - Number(Boolean(left.priority)),
  );
  for (const clip of clips.filter((clip) => clip.priority))
    console.log(clip.id, clip.priority, clip.start, clip.end);
}

const tritonLayout = [
  "[0:v:0]scale=2560:1440,split=4[game][left][right][board]",
  "[game]crop=900:930:880:0,scale=1080:1116[top]",
  "[left]crop=760:312:104:932,scale=540:222[first]",
  "[right]crop=760:312:1696:932,scale=540:222[second]",
  "[first][second]hstack[hands]",
  "[board]crop=520:258:1020:1130,scale=1080:536[pot]",
  "[top][hands][pot]vstack=3,pad=1080:1920:0:0:color=0x101917,setsar=1[out]",
].join(";");

function render() {
  const plan = read("shorts/candidates.json");
  if (!ids.length || plan.source !== outputs.source.sha256)
    throw Error("Select IDs from the current scan");
  for (const id of ids) {
    const clip: Clip = plan.clips.find((entry: Clip) => entry.id === id);
    if (!clip || !/^\d+-\d\d-\d\d$/.test(id))
      throw Error(`Unknown clip: ${id}`);
    const { start, end } = clip;
    if (
      !Number.isFinite(start) ||
      !Number.isFinite(end) ||
      start < 0 ||
      end <= start ||
      end - start > 60
    )
      throw Error(`Invalid cut: ${id}`);
    execFileSync(
      "ffmpeg",
      [
        "-v",
        "error",
        "-n",
        "-ss",
        String(start),
        "-i",
        join(project, outputs.source.path),
        "-t",
        String(end - start),
        "-an",
        ...(triton
          ? ["-filter_complex", tritonLayout, "-map", "[out]"]
          : [
              "-map",
              "0:v:0",
              "-vf",
              "scale=1080:1920:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=1080:1920:(ow-iw)/2:(oh-ih)/2:color=0x101917,setsar=1",
            ]),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "18",
        "-pix_fmt",
        "yuv420p",
        "-movflags",
        "+faststart",
        join(directory, `${id}.mp4`),
      ],
      { stdio: "inherit" },
    );
  }
}

if (command === "scan") scan();
else render();
