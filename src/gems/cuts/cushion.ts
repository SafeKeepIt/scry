import { CutGeometry, CutProportions, Point3, Face } from "../../types";

/** Superellipse point for rounded-square outline */
function superellipse(angle: number, radius: number, n: number): [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * radius;
  const z = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * radius;
  return [x, z];
}

export function createCushionCut(p: CutProportions = {}): CutGeometry {
  const crownHeight = p.crownHeight ?? 0.3;
  const pavilionDepth = p.pavilionDepth ?? 0.75;
  const tableRadius = p.tableSize ?? 0.4;
  const girdleRadius = 1.0;
  const sides = 12;
  const squareness = 3.5;

  const vertices: Point3[] = [];
  const faces: Face[] = [];

  // 0: table center
  vertices.push([0, crownHeight, 0]);

  // 1..12: table edge (rounded square, smaller)
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    const [x, z] = superellipse(angle, tableRadius, squareness);
    vertices.push([x, crownHeight, z]);
  }

  // 13..24: girdle (rounded square, full size)
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    const [x, z] = superellipse(angle, girdleRadius, squareness);
    vertices.push([x, 0, z]);
  }

  // 25: culet
  vertices.push([0, -pavilionDepth, 0]);
  const culetIdx = vertices.length - 1;

  // --- Table faces ---
  for (let i = 0; i < sides; i++) {
    faces.push([0, 1 + i, 1 + ((i + 1) % sides)]);
  }

  // --- Crown faces: table edge -> girdle (2 triangles per segment) ---
  for (let i = 0; i < sides; i++) {
    const te0 = 1 + i;
    const te1 = 1 + ((i + 1) % sides);
    const g0 = 13 + i;
    const g1 = 13 + ((i + 1) % sides);
    faces.push([te0, g0, g1]);
    faces.push([te0, g1, te1]);
  }

  // --- Pavilion faces: girdle -> culet ---
  for (let i = 0; i < sides; i++) {
    const g0 = 13 + i;
    const g1 = 13 + ((i + 1) % sides);
    faces.push([g0, culetIdx, g1]);
  }

  return {
    name: "cushion",
    description: "Cushion cut — rounded square outline with brilliant-style faceting",
    vertices,
    faces,
  };
}
