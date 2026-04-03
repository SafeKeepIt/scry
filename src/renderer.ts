import {
  CutGeometry,
  StoneMaterial,
  Rotation,
  LightPosition,
} from "./types";
import { renderWithThreeJS } from "./engines/threejs";
import { renderWithCustomEngine } from "./engines/custom";

export type Engine = "threejs" | "custom";

export function renderGemToSvg(
  geometry: CutGeometry,
  stone: StoneMaterial,
  rotation: Rotation,
  lightPosition: LightPosition,
  colorOverride?: string,
  engine: Engine = "threejs"
): string {
  if (engine === "custom") {
    return renderWithCustomEngine(
      geometry,
      stone,
      rotation,
      lightPosition,
      colorOverride
    );
  }
  return renderWithThreeJS(
    geometry,
    stone,
    rotation,
    lightPosition,
    colorOverride
  );
}
