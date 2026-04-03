import { JSDOM } from "jsdom";
import {
  Scene,
  PerspectiveCamera,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  MeshBasicMaterial,
  Color,
  Euler,
  DoubleSide,
  Vector3,
} from "three";
import { SVGRenderer } from "three/examples/jsm/renderers/SVGRenderer.js";
import {
  CutGeometry,
  StoneMaterial,
  Rotation,
  LightPosition,
} from "../types";

const SVG_SIZE = 200;

/**
 * Render a gem to SVG using Three.js SVGRenderer + jsdom.
 *
 * Pre-computes per-face colors from the stone material and light
 * direction, then uses SVGRenderer for projection, culling, and
 * depth sorting into an SVG document via jsdom.
 */
export function renderWithThreeJS(
  geometry: CutGeometry,
  stone: StoneMaterial,
  rotation: Rotation,
  lightPosition: LightPosition,
  colorOverride?: string
): string {
  // Set up jsdom as our virtual DOM
  const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
  const document = dom.window.document;

  // Patch global document for SVGRenderer (it uses document.createElementNS)
  const prevDocument = (globalThis as any).document;
  (globalThis as any).document = document;

  try {
    // Build BufferGeometry with pre-computed face colors
    const bufferGeom = buildBufferGeometry(
      geometry,
      stone,
      lightPosition,
      colorOverride
    );

    // MeshBasicMaterial with vertex colors — no scene lights needed,
    // we pre-compute all face colors ourselves for full control
    const material = new MeshBasicMaterial({
      vertexColors: true,
      side: DoubleSide,
    });
    const mesh = new Mesh(bufferGeom, material);

    // Apply rotation
    mesh.rotation.copy(
      new Euler(
        (rotation.x * Math.PI) / 180,
        (rotation.y * Math.PI) / 180,
        (rotation.z * Math.PI) / 180
      )
    );

    // Scene setup (no lights — colors are baked into vertices)
    const scene = new Scene();
    scene.add(mesh);

    // Camera
    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 4);
    camera.lookAt(0, 0, 0);

    // SVGRenderer
    const renderer = new SVGRenderer();
    renderer.setSize(SVG_SIZE, SVG_SIZE);
    renderer.setQuality("high");
    renderer.render(scene, camera);

    // Extract SVG — keep SVGRenderer's centered viewBox
    const svgElement = renderer.domElement;
    svgElement.setAttribute("xmlns", "http://www.w3.org/2000/svg");

    return svgElement.outerHTML;
  } finally {
    if (prevDocument === undefined) {
      delete (globalThis as any).document;
    } else {
      (globalThis as any).document = prevDocument;
    }
  }
}

/**
 * Build a BufferGeometry with per-face vertex colors computed from
 * the stone material's color ramp and the light direction.
 */
function buildBufferGeometry(
  cut: CutGeometry,
  stone: StoneMaterial,
  lightPosition: LightPosition,
  colorOverride?: string
): BufferGeometry {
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

  const positions: number[] = [];
  const colors: number[] = [];

  for (const [i0, i1, i2] of cut.faces) {
    const v0 = cut.vertices[i0];
    const v1 = cut.vertices[i1];
    const v2 = cut.vertices[i2];

    positions.push(...v0, ...v1, ...v2);

    // Face normal via cross product
    const edge1 = new Vector3(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
    const edge2 = new Vector3(v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]);
    const normal = new Vector3().crossVectors(edge1, edge2).normalize();

    // Light intensity from dot(normal, lightDir)
    const intensity = Math.max(0, Math.min(1, normal.dot(lightDir)));
    const adjusted = Math.pow(intensity, 2 - stone.shininess);

    // Color ramp: shadow -> base -> highlight
    const faceColor =
      adjusted < 0.5
        ? shadowColor.clone().lerp(baseColor, adjusted * 2)
        : baseColor.clone().lerp(highlightColor, (adjusted - 0.5) * 2);

    // Clamp to valid range
    faceColor.r = Math.min(1, Math.max(0, faceColor.r));
    faceColor.g = Math.min(1, Math.max(0, faceColor.g));
    faceColor.b = Math.min(1, Math.max(0, faceColor.b));

    // Same color for all 3 vertices of this face
    colors.push(faceColor.r, faceColor.g, faceColor.b);
    colors.push(faceColor.r, faceColor.g, faceColor.b);
    colors.push(faceColor.r, faceColor.g, faceColor.b);
  }

  const geom = new BufferGeometry();
  geom.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geom.setAttribute("color", new Float32BufferAttribute(colors, 3));
  geom.computeVertexNormals();
  return geom;
}
