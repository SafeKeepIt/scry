import { CutGeometry, Point3, Face } from "../../types";

/** Create an octagonal ring (rectangle with cut corners) at given y and scale */
function octRing(
  scaleX: number,
  scaleZ: number,
  y: number,
  cornerCut: number
): Point3[] {
  const cx = scaleX * cornerCut;
  const cz = scaleZ * cornerCut;
  return [
    [scaleX, y, cz],       // right, toward front
    [cx, y, scaleZ],        // toward right, front
    [-cx, y, scaleZ],       // toward left, front
    [-scaleX, y, cz],       // left, toward front
    [-scaleX, y, -cz],      // left, toward back
    [-cx, y, -scaleZ],      // toward left, back
    [cx, y, -scaleZ],       // toward right, back
    [scaleX, y, -cz],       // right, toward back
  ];
}

export function createEmeraldCut(): CutGeometry {
  const vertices: Point3[] = [];
  const faces: Face[] = [];

  const aspectX = 1.0;
  const aspectZ = 0.7;
  const cornerCut = 0.4;

  // Ring 0 (verts 0..7): table
  const tableVerts = octRing(aspectX * 0.55, aspectZ * 0.55, 0.3, cornerCut);
  vertices.push(...tableVerts);

  // Ring 1 (verts 8..15): crown step
  const crownStepVerts = octRing(aspectX * 0.8, aspectZ * 0.8, 0.15, cornerCut);
  vertices.push(...crownStepVerts);

  // Ring 2 (verts 16..23): girdle
  const girdleVerts = octRing(aspectX, aspectZ, 0, cornerCut);
  vertices.push(...girdleVerts);

  // Ring 3 (verts 24..31): pavilion step
  const pavStepVerts = octRing(aspectX * 0.65, aspectZ * 0.65, -0.35, cornerCut);
  vertices.push(...pavStepVerts);

  // 32: keel center (bottom point)
  vertices.push([0, -0.7, 0]);
  const keelIdx = 32;

  const sides = 8;

  // --- Table: 6 triangles filling the octagon ---
  // Fan from vertex 0
  for (let i = 1; i < sides - 1; i++) {
    faces.push([0, i, i + 1]);
  }

  // --- Crown step facets: ring 0 -> ring 1 ---
  for (let i = 0; i < sides; i++) {
    const t0 = i;
    const t1 = (i + 1) % sides;
    const c0 = sides + i;
    const c1 = sides + ((i + 1) % sides);
    faces.push([t0, c0, c1]);
    faces.push([t0, c1, t1]);
  }

  // --- Crown to girdle: ring 1 -> ring 2 ---
  for (let i = 0; i < sides; i++) {
    const c0 = sides + i;
    const c1 = sides + ((i + 1) % sides);
    const g0 = sides * 2 + i;
    const g1 = sides * 2 + ((i + 1) % sides);
    faces.push([c0, g0, g1]);
    faces.push([c0, g1, c1]);
  }

  // --- Pavilion step: ring 2 -> ring 3 ---
  for (let i = 0; i < sides; i++) {
    const g0 = sides * 2 + i;
    const g1 = sides * 2 + ((i + 1) % sides);
    const p0 = sides * 3 + i;
    const p1 = sides * 3 + ((i + 1) % sides);
    faces.push([g0, p0, p1]);
    faces.push([g0, p1, g1]);
  }

  // --- Pavilion bottom: ring 3 -> keel ---
  for (let i = 0; i < sides; i++) {
    const p0 = sides * 3 + i;
    const p1 = sides * 3 + ((i + 1) % sides);
    faces.push([p0, keelIdx, p1]);
  }

  return {
    name: "emerald",
    description:
      "Emerald step cut — rectangular with cut corners and parallel step facets",
    vertices,
    faces,
  };
}
