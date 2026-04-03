import { CutGeometry, CutProportions, Point3, Face } from "../../types";

/** Octagonal ring (rectangle with cut corners) at a given y and scale */
function octRing(
  scaleX: number,
  scaleZ: number,
  y: number,
  cornerCut: number
): Point3[] {
  const cx = scaleX * cornerCut;
  const cz = scaleZ * cornerCut;
  return [
    [ scaleX,  y,  cz],
    [ cx,      y,  scaleZ],
    [-cx,      y,  scaleZ],
    [-scaleX,  y,  cz],
    [-scaleX,  y, -cz],
    [-cx,      y, -scaleZ],
    [ cx,      y, -scaleZ],
    [ scaleX,  y, -cz],
  ];
}

export function createEmeraldCut(p: CutProportions = {}): CutGeometry {
  const crownHeight = p.crownHeight ?? 0.3;
  const pavilionDepth = p.pavilionDepth ?? 0.7;
  const tableScale = p.tableSize ?? 0.55;

  const vertices: Point3[] = [];
  const faces: Face[] = [];

  const aspectX = 1.0;
  const aspectZ = 0.7;
  const cornerCut = 0.4;

  // Ring 0 (verts 0..7): table
  vertices.push(...octRing(aspectX * tableScale, aspectZ * tableScale, crownHeight, cornerCut));

  // Ring 1 (verts 8..15): crown step
  const crownStep = tableScale + (1 - tableScale) * 0.5;
  vertices.push(...octRing(aspectX * crownStep, aspectZ * crownStep, crownHeight * 0.5, cornerCut));

  // Ring 2 (verts 16..23): girdle
  vertices.push(...octRing(aspectX, aspectZ, 0, cornerCut));

  // Ring 3 (verts 24..31): pavilion step
  const pavStep = 0.65;
  vertices.push(...octRing(aspectX * pavStep, aspectZ * pavStep, -pavilionDepth * 0.5, cornerCut));

  // 32: keel point
  vertices.push([0, -pavilionDepth, 0]);
  const keelIdx = 32;

  const sides = 8;

  // --- Table: fan of 6 triangles ---
  for (let i = 1; i < sides - 1; i++) {
    faces.push([0, i, i + 1]);
  }

  // --- Crown step: ring 0 -> ring 1 ---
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
    description: "Emerald step cut — rectangular with cut corners and parallel step facets",
    vertices,
    faces,
  };
}
