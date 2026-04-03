import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["cjs"],
  // Bundle three.js into a single scope so SVGRenderer's
  // `instanceof Camera` check works (avoids ESM/CJS dual-package hazard)
  noExternal: ["three"],
});
