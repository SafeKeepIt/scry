# Scry

## Project

MCP tool server that renders 3D gemstones to SVG. TypeScript project.
Entry point: `src/index.ts`. Output: `dist/`.

## Commands

- `npm install` — install dependencies
- `npm run build` — compile and bundle via tsup
- `npm run dev` — watch mode for development

## Architecture

- `src/index.ts` — entry point, connects MCP server to stdio transport
- `src/server.ts` — MCP server setup and tool registration (render_gem, list_cuts, list_stones)
- `src/renderer.ts` — engine facade, delegates to selected engine
- `src/engines/threejs.ts` — **default engine**: Three.js SVGRenderer + jsdom
- `src/engines/custom.ts` — alternate engine: custom `<polygon>` renderer (Three.js math only, no DOM)
- `src/types.ts` — shared TypeScript interfaces
- `src/gems/cuts/` — geometry definitions per cut type (brilliant, cushion, emerald)
- `src/gems/stones.ts` — stone material definitions (diamond, ruby, emerald)

## Conventions

- TypeScript strict mode enabled
- CommonJS output bundled via tsup (handles Three.js ESM→CJS)
- Target: ES2016
- All logging to stderr (stdout reserved for MCP JSON-RPC protocol)
- Gem geometry: arrays of `Point3` vertices and `Face` triangle indices
- SVG output: flat-shaded faces, no gradients/filters/JS
