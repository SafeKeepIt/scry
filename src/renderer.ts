import { Resvg } from "@resvg/resvg-js";
import { RenderParams } from "./types";
import { CutGeometry } from "./types";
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
  engine: Engine = "threejs"
): RenderResult {
  const svg =
    engine === "custom"
      ? renderWithCustomEngine(geometry, params)
      : renderWithThreeJS(geometry, params);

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

  return result;
}
