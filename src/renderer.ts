import { Resvg } from "@resvg/resvg-js";
import type { Logger } from "pino";
import { RenderParams, CutGeometry } from "./types";
import { renderWithThreeJS } from "./engines/threejs";
import { renderWithCustomEngine } from "./engines/custom";

export type Engine = "threejs" | "custom";

export interface RenderResult {
  svg?: string;
  png?: Buffer;
}

export function renderGem(
  geometry: CutGeometry,
  params: RenderParams,
  engine: Engine = "threejs",
  logger: Logger,
): RenderResult {
  const log = logger.child({ name: "scry.renderer" });
  log.debug({ engine, format: params.format, stone: params.stone.name, cut: params.cut }, "rendering");

  const svg =
    engine === "custom"
      ? renderWithCustomEngine(geometry, params, log)
      : renderWithThreeJS(geometry, params, log);

  const result: RenderResult = {};

  if (params.format === "svg" || params.format === "both") {
    result.svg = svg;
  }

  if (params.format === "png" || params.format === "both") {
    const resvg = new Resvg(svg, {
      fitTo: { mode: "width", value: params.size },
    });
    result.png = Buffer.from(resvg.render().asPng());
  }

  log.debug({ engine, format: params.format }, "render complete");
  return result;
}
