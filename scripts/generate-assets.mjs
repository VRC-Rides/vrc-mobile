// Generates the original app artwork (icon, adaptive icon, splash, favicon, notification icon).
// Run:  npx --yes -p sharp node scripts/generate-assets.mjs   (sharp is not an app dependency)
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
let sharp;
try {
  sharp = require("sharp");
} catch {
  // npx -p puts the package on NODE_PATH
  sharp = require(join(process.env.NODE_PATH?.split(/[;:]/)[0] ?? "", "sharp"));
}

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "assets");
mkdirSync(out, { recursive: true });

// Theme colours (src/theme/tokens.ts)
const PRIMARY = "#7A1F1F";
const ACCENT = "#C9A24B";
const CREAM = "#FAF7F1";
const INK = "#1A1A1A";

/** A vintage coupe in side view, drawn in a 1024 box and centred on (512, 540). */
function car({ body, glass, tyre, hub, arch }) {
  return `
  <g>
    <path d="M165 612 L165 548 Q165 508 208 500 L322 484 L392 402 Q414 374 452 374 L592 374
             Q630 374 656 402 L716 484 L806 500 Q860 510 860 556 L860 612 Z" fill="${body}"/>
    <path d="M418 410 L452 404 L506 404 L506 478 L352 480 Z M530 404 L594 404 Q612 404 626 420
             L672 480 L530 478 Z" fill="${glass}"/>
    <rect x="165" y="560" width="695" height="14" fill="${glass}" opacity="0.35"/>
    <circle cx="300" cy="618" r="104" fill="${arch}"/>
    <circle cx="725" cy="618" r="104" fill="${arch}"/>
    <circle cx="300" cy="618" r="78" fill="${tyre}"/>
    <circle cx="725" cy="618" r="78" fill="${tyre}"/>
    <circle cx="300" cy="618" r="40" fill="${hub}"/>
    <circle cx="725" cy="618" r="40" fill="${hub}"/>
    <circle cx="300" cy="618" r="10" fill="${tyre}"/>
    <circle cx="725" cy="618" r="10" fill="${tyre}"/>
    <rect x="150" y="536" width="26" height="40" rx="10" fill="${hub}"/>
    <rect x="850" y="536" width="26" height="40" rx="10" fill="${hub}"/>
  </g>`;
}

const gold = { body: ACCENT, glass: PRIMARY, tyre: INK, hub: CREAM, arch: PRIMARY };

const iconSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <rect width="1024" height="1024" fill="${PRIMARY}"/>
  <circle cx="512" cy="512" r="452" fill="none" stroke="${ACCENT}" stroke-width="14"/>
  <circle cx="512" cy="512" r="420" fill="none" stroke="${CREAM}" stroke-width="4" opacity="0.6"/>
  <g transform="translate(512 512) scale(0.92) translate(-512 -540)">${car(gold)}</g>
  <path d="M250 676 L774 676" stroke="${ACCENT}" stroke-width="8" stroke-linecap="round"/>
</svg>`;

// Adaptive foreground: keep everything inside the central 66% safe zone, background is a flat colour.
const adaptiveSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <g transform="translate(512 512) scale(0.66) translate(-512 -540)">${car(gold)}</g>
</svg>`;

const splashSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <g transform="translate(512 512) scale(0.9) translate(-512 -540)">${car({ ...gold, arch: PRIMARY })}</g>
</svg>`;

const white = { body: "#fff", glass: "#000", tyre: "#fff", hub: "#000", arch: "#000" };
// Notification icons are masks: white shape on transparent.
const notifSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <path d="M165 612 L165 548 Q165 508 208 500 L322 484 L392 402 Q414 374 452 374 L592 374 Q630 374 656 402
           L716 484 L806 500 Q860 510 860 556 L860 612 Z" fill="#fff"/>
  <circle cx="300" cy="618" r="80" fill="#fff"/><circle cx="725" cy="618" r="80" fill="#fff"/>
</svg>`;
void white;

async function png(svg, name, size, opts = {}) {
  await sharp(Buffer.from(svg))
    .resize(size, size)
    .png({ compressionLevel: 9, palette: true, quality: 90, ...opts })
    .toFile(join(out, name));
  console.log("wrote", name);
}

await png(iconSvg, "icon.png", 1024);
await png(adaptiveSvg, "adaptive-icon.png", 1024);
await png(splashSvg, "splash-icon.png", 1024);
await png(iconSvg, "favicon.png", 48);
await png(notifSvg, "notification-icon.png", 256);
console.log("done");
