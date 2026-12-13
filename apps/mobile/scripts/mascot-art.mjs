// Renders the app icon, Android adaptive icon layers, splash image and favicon from
// assets/bun.svg (Bun in the idle pose, with the headband, copied from what src/components/Mascot.tsx draws:
// open /mascot-lab?art=white&mood=idle and copy the 200x200 layers if the art changes).
// Windows dev tool: uses headless Microsoft Edge to rasterise.
//   node scripts/mascot-art.mjs
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const EDGE = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
// "Pip mist": a soft tint of the brand blue, so the white bunny and blue headband stand out.
const BG = "#E8EBFF";
const root = resolve(import.meta.dirname, "..");
const art = readFileSync(join(root, "assets/bun.svg"), "utf8");
const inner = art.slice(art.indexOf(">") + 1, art.lastIndexOf("</svg>"));
const work = mkdtempSync(join(tmpdir(), "bun-art-"));
// The headband's "9 Bands" is set in Outfit Bold, as in the app.
const OUTFIT = join(root, "node_modules/@expo-google-fonts/outfit/700Bold/Outfit_700Bold.ttf").replace(/\\/g, "/");
const FONT = `<style>@font-face{font-family:"Outfit_700Bold";src:url("file:///${OUTFIT}")}</style>`;

// The face-filled crop: ears to paws, so the head fills the icon like a sticker.
const FACE = { x: 18, y: 2, w: 164, h: 164 };

function svg(viewBox, body, bg) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="1024" height="1024">${bg ? `<rect x="-500" y="-500" width="2000" height="2000" fill="${bg}"/>` : ""}${body}</svg>`;
}

/** The same crop, shrunk to `fill` of the canvas and centred (adaptive icon safe zone). */
function padded(fill) {
  const side = FACE.w / fill;
  const cx = FACE.x + FACE.w / 2;
  const cy = FACE.y + FACE.h / 2;
  return `${cx - side / 2} ${cy - side / 2} ${side} ${side}`;
}

// Monochrome (Android 13 themed icons): a one-colour silhouette with the face cut out.
const ink = new Set(["#2A2233", "#FFB6C6", "#F2849C", "#2F45E6", "#1F33B8"]);
const mono = inner
  .replace(/(fill|stroke)="(#[0-9A-F]{6})"/gi, (_, a, col) => `${a}="${ink.has(col.toUpperCase()) ? "#000000" : "#FFFFFF"}"`)
  .replace(/<g opacity="0.85">.*?<\/g>/, "");
const monoBody = `<mask id="m"><rect x="-500" y="-500" width="2000" height="2000" fill="#000"/>${mono}</mask><rect x="-500" y="-500" width="2000" height="2000" fill="#FFFFFF" mask="url(#m)"/>`;

const outputs = [
  ["icon.png", svg(`${FACE.x} ${FACE.y} ${FACE.w} ${FACE.h}`, inner, BG), 1024],
  ["favicon.png", svg(`${FACE.x} ${FACE.y} ${FACE.w} ${FACE.h}`, inner, BG), 196],
  ["android-icon-background.png", svg("0 0 10 10", "", BG), 1024],
  ["android-icon-foreground.png", svg(padded(0.62), inner), 1024],
  ["android-icon-monochrome.png", svg(padded(0.62), monoBody), 1024],
  ["splash-icon.png", svg("-8 -8 216 216", inner), 1024],
];

for (const [name, markup, size] of outputs) {
  const html = join(work, `${name}.html`);
  writeFileSync(html, `<!doctype html><html><head>${FONT}</head><body style="margin:0;background:transparent"><div style="width:${size}px;height:${size}px">${markup.replace('width="1024" height="1024"', `width="${size}" height="${size}"`)}</div></body></html>`);
  execFileSync(EDGE, [
    "--headless=new",
    "--disable-gpu",
    "--hide-scrollbars",
    "--default-background-color=00000000",
    "--virtual-time-budget=3000", // lets the font load before the screenshot
    `--window-size=${size},${size}`,
    `--screenshot=${join(root, "assets", name)}`,
    `file:///${html.replace(/\\/g, "/")}`,
  ]);
  console.log("wrote assets/" + name);
}
