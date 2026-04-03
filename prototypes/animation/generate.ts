/**
 * Generates a CSS-animated SVG of a diamond rotating on its Y axis.
 * 36 frames at 10° steps, 100 ms per frame → 3.6 s per revolution.
 * Output: prototypes/animation/diamond.svg
 *
 * Run via:  npm run generate:animation
 */

import { createBrilliantCut } from "../../src/domains/gems/cuts/brilliant";
import { getStone } from "../../src/domains/gems/stones";
import { renderWithThreeJS } from "../../src/engines/threejs";
import type { RenderParams } from "../../src/types";
import * as fs from "fs";
import * as path from "path";

const FRAMES = 36;
const FRAME_MS = 100;
const SIZE = 300;
const BG = "#0d0d1a";

/** Extract the children of the outer <svg> element as a string. */
function extractInner(svg: string): string {
  const start = svg.indexOf(">", svg.indexOf("<svg")) + 1;
  const end = svg.lastIndexOf("</svg>");
  return svg.slice(start, end).trim();
}

/** Pull the viewBox attribute value out of an SVG string. */
function extractViewBox(svg: string): string | null {
  const m = svg.match(/viewBox="([^"]*)"/);
  return m ? m[1] : null;
}

function main(): void {
  const stone = getStone("diamond");
  if (!stone) throw new Error("Stone 'diamond' not found");
  const cut = createBrilliantCut();

  process.stderr.write(`Rendering ${FRAMES} frames...\n`);

  const svgFrames: string[] = [];
  for (let i = 0; i < FRAMES; i++) {
    const params: RenderParams = {
      cut: "brilliant",
      stone,
      rotation: { x: -15, y: (360 / FRAMES) * i, z: 0 },
      light: { position: { x: 2, y: 3, z: 4 }, color: "#ffffff", intensity: 1.5 },
      ambientIntensity: 0.12,
      format: "svg",
      size: SIZE,
      background: BG,
    };
    svgFrames.push(renderWithThreeJS(cut, params));
    process.stderr.write(`  frame ${i + 1}/${FRAMES}\r`);
  }
  process.stderr.write("\n");

  const viewBox = extractViewBox(svgFrames[0]) ?? `0 0 ${SIZE} ${SIZE}`;
  const totalSec = (FRAMES * FRAME_MS) / 1000;
  const pct = ((1 / FRAMES) * 100).toFixed(6);

  // CSS: all frames start hidden; each frame animates into view at its offset.
  // step-end inside the keyframe prevents any smooth crossfade on opacity.
  const delayRules = Array.from(
    { length: FRAMES },
    (_, i) => `.f${i}{animation-delay:${((i * FRAME_MS) / 1000).toFixed(3)}s}`,
  ).join("");

  const css = [
    `<style>`,
    `.f{opacity:0;animation:s ${totalSec}s linear infinite}`,
    `@keyframes s{0%{opacity:1;animation-timing-function:step-end}${pct}%{opacity:0}}`,
    delayRules,
    `</style>`,
  ].join("");

  // Each frame is a <g> containing the paths produced by the renderer.
  // The background colour is re-stated as a rect so that stacked transparent
  // frames don't show through to white.
  const [vx, vy, vw, vh] = viewBox.split(" ").map(Number);
  const bgRect = `<rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="${BG}"/>`;

  const frameGroups = svgFrames
    .map((svg, i) => `<g class="f f${i}">${extractInner(svg)}</g>`)
    .join("\n");

  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${SIZE}" height="${SIZE}">`,
    css,
    bgRect,
    frameGroups,
    `</svg>`,
  ].join("\n");

  const outPath = path.join(process.cwd(), "prototypes", "animation", "diamond.svg");
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out);
  process.stderr.write(`Written: ${outPath}\n`);
}

main();
