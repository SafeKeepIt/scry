import { Vector3, Matrix4, Euler, Color } from "three";
import {
  CutGeometry,
  StoneMaterial,
  Rotation,
  LightPosition,
} from "../types";

const SVG_SIZE = 200;
const CAMERA_DISTANCE = 5;
const PROJECTION_SCALE = 80;

interface ProjectedFace {
  points: [number, number][];
  fillColor: string;
  depth: number;
}

/**
 * Custom renderer that produces pure <polygon> SVG elements.
 * Uses Three.js only for math (Vector3, Matrix4, Euler, Color).
 * No DOM needed — generates SVG as a plain string.
 */
export function renderWithCustomEngine(
  geometry: CutGeometry,
  stone: StoneMaterial,
  rotation: Rotation,
  lightPosition: LightPosition,
  colorOverride?: string
): string {
  // Convert vertices to Vector3 and apply rotation
  const euler = new Euler(
    (rotation.x * Math.PI) / 180,
    (rotation.y * Math.PI) / 180,
    (rotation.z * Math.PI) / 180
  );
  const rotMatrix = new Matrix4().makeRotationFromEuler(euler);

  const transformed = geometry.vertices.map(([x, y, z]) =>
    new Vector3(x, y, z).applyMatrix4(rotMatrix)
  );

  // Color setup
  const baseColor = new Color(colorOverride ?? stone.baseColor);
  const highlightColor = colorOverride
    ? new Color(colorOverride).lerp(new Color("#FFFFFF"), 0.5)
    : new Color(stone.highlightColor);
  const shadowColor = colorOverride
    ? new Color(colorOverride).lerp(new Color("#000000"), 0.4)
    : new Color(stone.shadowColor);

  const lightDir = new Vector3(
    lightPosition.x,
    lightPosition.y,
    lightPosition.z
  ).normalize();

  // Process each face
  const projectedFaces: ProjectedFace[] = [];

  for (const [i0, i1, i2] of geometry.faces) {
    const v0 = transformed[i0];
    const v1 = transformed[i1];
    const v2 = transformed[i2];

    // Face normal
    const edge1 = new Vector3().subVectors(v1, v0);
    const edge2 = new Vector3().subVectors(v2, v0);
    const normal = new Vector3().crossVectors(edge1, edge2).normalize();

    // Backface culling (camera looks down -z, so faces pointing toward camera have +z normals)
    if (normal.z <= 0) continue;

    // Lighting
    const intensity = Math.max(0, normal.dot(lightDir));
    const adjusted = Math.pow(intensity, 2 - stone.shininess);

    const faceColor =
      adjusted < 0.5
        ? shadowColor.clone().lerp(baseColor, adjusted * 2)
        : baseColor.clone().lerp(highlightColor, (adjusted - 0.5) * 2);

    // Perspective projection
    const project = (v: Vector3): [number, number] => {
      const scale = CAMERA_DISTANCE / (CAMERA_DISTANCE - v.z);
      return [
        SVG_SIZE / 2 + v.x * PROJECTION_SCALE * scale,
        SVG_SIZE / 2 - v.y * PROJECTION_SCALE * scale,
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

  // Build SVG
  const polygons = projectedFaces.map((face) => {
    const pts = face.points
      .map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`)
      .join(" ");
    return `  <polygon points="${pts}" fill="${face.fillColor}" stroke="${face.fillColor}" stroke-width="0.5"/>`;
  });

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SVG_SIZE} ${SVG_SIZE}" width="${SVG_SIZE}" height="${SVG_SIZE}">`,
    ...polygons,
    `</svg>`,
  ].join("\n");
}
