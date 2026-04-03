import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["prototypes/animation/generate.ts"],
  format: ["cjs"],
  outDir: "prototypes/animation/dist",
  // Must bundle three.js to a single module scope so SVGRenderer's
  // `instanceof Camera` check doesn't fail (ESM/CJS dual-package hazard).
  noExternal: ["three"],
  dts: false,
  sourcemap: false,
  splitting: false,
});
