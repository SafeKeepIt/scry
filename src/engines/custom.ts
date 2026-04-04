import { Vector3, Matrix4, Euler, Color } from "three";
import type { Logger } from "pino";
import { CutGeometry, RenderParams } from "../types";

const CAMERA_DISTANCE = 5;
const PROJECTION_SCALE = 80;

interface ProjectedFace {
  points: [number, number][];
  fillColor: string;
  depth: number;
}

/**
 * Alternate engine: custom <polygon> SVG renderer.
 * Uses Three.js only for math (Vector3, Matrix4, Euler, Color).
 * No DOM — generates SVG as a plain string.
 */
export function renderWithCustomEngine(
  geometry: CutGeometry,
  params: RenderParams,
  logger: Logger,
): string {
  const log = logger.child({ name: "scry.engine.custom" });
  log.debug({ stone: params.stone.name, cut: geometry.name, size: params.size }, "custom engine starting");
  const { stone } = params;
  const shininess = params.shininess ?? stone.shininess;
  const ior = params.refractionIndex ?? stone.ior;

  const euler = new Euler(
    (params.rotation.x * Math.PI) / 180,
    (params.rotation.y * Math.PI) / 180,
    (params.rotation.z * Math.PI) / 180
  );
  const rotMatrix = new Matrix4().makeRotationFromEuler(euler);
  const transformed = geometry.vertices.map(([x, y, z]) =>
    new Vector3(x, y, z).applyMatrix4(rotMatrix)
  );

  const baseColor = new Color(params.colorOverride ?? stone.baseColor);
  const highlightColor = params.colorOverride
    ? new Color(params.colorOverride).lerp(new Color("#FFFFFF"), 0.5)
    : new Color(stone.highlightColor);
  const shadowColor = params.colorOverride
    ? new Color(params.colorOverride).lerp(new Color("#000000"), 0.4)
    : new Color(stone.shadowColor);

  const lightColor = new Color(params.light.color);
  const lightIntensity = params.light.intensity;
  const { x, y, z } = params.light.position;
  const lightDir = new Vector3(x, y, z).normalize();

  const iorContrast = Math.min(2.0, ior / 1.5);
  const size = params.size;

  const projectedFaces: ProjectedFace[] = [];

  for (const [i0, i1, i2] of geometry.faces) {
    const v0 = transformed[i0];
    const v1 = transformed[i1];
    const v2 = transformed[i2];

    const edge1 = new Vector3().subVectors(v1, v0);
    const edge2 = new Vector3().subVectors(v2, v0);
    const normal = new Vector3().crossVectors(edge1, edge2).normalize();

    // Backface culling
    if (normal.z <= 0) continue;

    const diffuse = Math.max(0, Math.min(1, normal.dot(lightDir)));
    const shaped = Math.pow(diffuse * lightIntensity, iorContrast * (2 - shininess));
    const t = Math.max(0, Math.min(1, shaped));

    const faceColor =
      t < 0.5
        ? shadowColor.clone().lerp(baseColor, t * 2)
        : baseColor.clone().lerp(highlightColor, (t - 0.5) * 2);

    faceColor.r = Math.min(1, faceColor.r * lightColor.r);
    faceColor.g = Math.min(1, faceColor.g * lightColor.g);
    faceColor.b = Math.min(1, faceColor.b * lightColor.b);

    if (ior > 1.8) {
      const dispersion = (ior - 1.8) * 0.3 * (1 - diffuse);
      faceColor.r = Math.min(1, faceColor.r + dispersion * 0.4);
      faceColor.b = Math.min(1, faceColor.b + dispersion * 0.7);
    }

    const amb = params.ambientIntensity;
    faceColor.r = Math.min(1, Math.max(0, faceColor.r + amb * baseColor.r));
    faceColor.g = Math.min(1, Math.max(0, faceColor.g + amb * baseColor.g));
    faceColor.b = Math.min(1, Math.max(0, faceColor.b + amb * baseColor.b));

    const project = (v: Vector3): [number, number] => {
      const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - v.z);
      return [
        size / 2 + v.x * PROJECTION_SCALE * scale,
        size / 2 - v.y * PROJECTION_SCALE * scale,
      ];
    };

    projectedFaces.push({
      points: [project(v0), project(v1), project(v2)],
      fillColor: "#" + faceColor.getHexString(),
      depth: (v0.z + v1.z + v2.z) / 3,
    });
  }

  // Painter's algorithm: back-to-front
  projectedFaces.sort((a, b) => a.depth - b.depth);

  const polygons = projectedFaces.map((face) => {
    const pts = face.points
      .map(([px, py]) => `${px.toFixed(2)},${py.toFixed(2)}`)
      .join(" ");
    return `  <polygon points="${pts}" fill="${face.fillColor}" stroke="${face.fillColor}" stroke-width="0.5"/>`;
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" style="background:${params.background}">`,
    ...polygons,
    `</svg>`,
  ].join("\n");
}
