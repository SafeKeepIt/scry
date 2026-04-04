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
import type { Logger } from "pino";
import { CutGeometry, RenderParams } from "../types";

/**
 * Default engine: Three.js SVGRenderer + jsdom.
 *
 * Pre-computes per-face colours using the stone's shadow→base→highlight
 * ramp, shaped by light angle, IOR contrast, and dispersion.
 * SVGRenderer handles projection, backface culling, and depth sorting.
 */
export function renderWithThreeJS(
  geometry: CutGeometry,
  params: RenderParams,
  logger: Logger,
): string {
  const log = logger.child({ name: "scry.engine.threejs" });
  const dom = new JSDOM("<!DOCTYPE html><html><body></body></html>");
  const prev = (globalThis as any).document;
  (globalThis as any).document = dom.window.document;

  log.debug({ stone: params.stone.name, cut: geometry.name, size: params.size }, "SVGRenderer starting");
  try {
    const geom = buildGeometry(geometry, params);
    const mesh = new Mesh(
      geom,
      new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })
    );
    mesh.rotation.copy(
      new Euler(
        (params.rotation.x * Math.PI) / 180,
        (params.rotation.y * Math.PI) / 180,
        (params.rotation.z * Math.PI) / 180
      )
    );

    const scene = new Scene();
    scene.background = new Color(params.background);
    scene.add(mesh);

    const camera = new PerspectiveCamera(45, 1, 0.1, 100);
    camera.position.set(0, 0, 4);
    camera.lookAt(0, 0, 0);

    const renderer = new SVGRenderer();
    renderer.setSize(params.size, params.size);
    renderer.setClearColor(new Color(params.background), 1);
    renderer.setQuality("high");
    renderer.render(scene, camera);

    const svgEl = renderer.domElement;
    svgEl.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    log.debug("SVGRenderer complete");
    return svgEl.outerHTML;
  } finally {
    if (prev === undefined) delete (globalThis as any).document;
    else (globalThis as any).document = prev;
  }
}

function buildGeometry(cut: CutGeometry, params: RenderParams): BufferGeometry {
  const { stone } = params;
  const shininess = params.shininess ?? stone.shininess;
  const ior = params.refractionIndex ?? stone.ior;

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

  // Higher IOR → steeper ramp → more contrast between faces (more sparkle)
  const iorContrast = Math.min(2.0, ior / 1.5);

  const positions: number[] = [];
  const colors: number[] = [];

  for (const [i0, i1, i2] of cut.faces) {
    const v0 = cut.vertices[i0];
    const v1 = cut.vertices[i1];
    const v2 = cut.vertices[i2];

    positions.push(...v0, ...v1, ...v2);

    const edge1 = new Vector3(v1[0] - v0[0], v1[1] - v0[1], v1[2] - v0[2]);
    const edge2 = new Vector3(v2[0] - v0[0], v2[1] - v0[1], v2[2] - v0[2]);
    const normal = new Vector3().crossVectors(edge1, edge2).normalize();

    // Diffuse from light angle
    const diffuse = Math.max(0, Math.min(1, normal.dot(lightDir)));

    // Shape the ramp with IOR contrast and shininess
    const shaped = Math.pow(diffuse * lightIntensity, iorContrast * (2 - shininess));
    const t = Math.max(0, Math.min(1, shaped));

    // Shadow → base → highlight
    const faceColor =
      t < 0.5
        ? shadowColor.clone().lerp(baseColor, t * 2)
        : baseColor.clone().lerp(highlightColor, (t - 0.5) * 2);

    // Tint by light colour
    faceColor.r = Math.min(1, faceColor.r * lightColor.r);
    faceColor.g = Math.min(1, faceColor.g * lightColor.g);
    faceColor.b = Math.min(1, faceColor.b * lightColor.b);

    // Dispersion: high-IOR gems show a faint blue/red shift on steep faces
    if (ior > 1.8) {
      const dispersion = (ior - 1.8) * 0.3 * (1 - diffuse);
      faceColor.r = Math.min(1, faceColor.r + dispersion * 0.4);
      faceColor.b = Math.min(1, faceColor.b + dispersion * 0.7);
    }

    // Ambient fill (additive)
    const amb = params.ambientIntensity;
    faceColor.r = Math.min(1, Math.max(0, faceColor.r + amb * baseColor.r));
    faceColor.g = Math.min(1, Math.max(0, faceColor.g + amb * baseColor.g));
    faceColor.b = Math.min(1, Math.max(0, faceColor.b + amb * baseColor.b));

    // Same colour on all three vertices of this face (flat shading)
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
