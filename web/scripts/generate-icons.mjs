// Generates the favicon, app icons and PWA icons from one SVG (the header's pink spade).
//   node scripts/generate-icons.mjs
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const GROUND = "#0A0910";
const BRAND = "#FF3D8B";

// lucide "spade" (24×24), the same icon as the header logo
const SPADE = `
  <path d="M12 18v4"/>
  <path d="M2 14.499a5.5 5.5 0 0 0 9.591 3.675.6.6 0 0 1 .818.001A5.5 5.5 0 0 0 22 14.5c0-2.29-1.5-4-3-5.5l-5.492-5.312a2 2 0 0 0-3-.02L5 8.999c-1.5 1.5-3 3.2-3 5.5"/>`;

/**
 * @param {object} o
 * @param {number} o.scale  spade size as a share of the canvas
 * @param {number} o.radius corner radius as a share of the canvas (0 = full bleed square)
 * @param {boolean} o.glow  soft pink glow behind the spade (off for tiny sizes, where it turns to mud)
 */
function svg({ scale, radius, glow }) {
  const S = 512;
  const k = (S * scale) / 20; // spade spans ~20 of its 24 units
  const tx = S / 2 - 12 * k;
  const ty = S / 2 - 12.6 * k;
  const spade = `<g transform="translate(${tx} ${ty}) scale(${k})" fill="${BRAND}" stroke="${BRAND}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SPADE}</g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}">
  <defs>
    <radialGradient id="aura" cx="50%" cy="18%" r="75%">
      <stop offset="0" stop-color="${BRAND}" stop-opacity="0.28"/>
      <stop offset="1" stop-color="${BRAND}" stop-opacity="0"/>
    </radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${S * 0.035}"/></filter>
  </defs>
  <rect width="${S}" height="${S}" rx="${S * radius}" fill="${GROUND}"/>
  <rect width="${S}" height="${S}" rx="${S * radius}" fill="url(#aura)"/>
  ${glow ? `<g filter="url(#glow)" opacity="0.7">${spade}</g>` : ""}
  ${spade}
</svg>`;
}

const png = (source, size) => sharp(Buffer.from(source)).resize(size, size).png().toBuffer();

/** .ico with embedded PNGs (supported by every browser that still asks for favicon.ico). */
function ico(images) {
  const header = Buffer.alloc(6 + images.length * 16);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt16LE(1, e + 4); // colour planes
    header.writeUInt16LE(32, e + 6); // bits per pixel
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

const rounded = svg({ scale: 0.6, radius: 0.22, glow: true });
const tiny = svg({ scale: 0.72, radius: 0.22, glow: false });
const square = svg({ scale: 0.56, radius: 0, glow: true });
// Maskable: launchers crop to a circle/squircle, keep the spade inside the 80% safe zone.
const maskable = svg({ scale: 0.44, radius: 0, glow: true });

await mkdir("public/icons", { recursive: true });
await writeFile("src/app/icon.svg", rounded);
const icoImages = await Promise.all(
  [16, 32, 48].map(async (size) => ({ size, data: await png(size < 48 ? tiny : rounded, size) })),
);
await writeFile("src/app/favicon.ico", ico(icoImages));
await writeFile("src/app/apple-icon.png", await png(square, 180));
await writeFile("public/icons/icon-192.png", await png(rounded, 192));
await writeFile("public/icons/icon-512.png", await png(rounded, 512));
await writeFile("public/icons/maskable-512.png", await png(maskable, 512));
console.log("icons written");
