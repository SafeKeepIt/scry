import { CutGeometry, Point3, Face } from "../../types";

export function createBrilliantCut(): CutGeometry {
  const crownHeight = 0.35;
  const pavilionDepth = 0.85;
  const tableRadius = 0.45;
  const crownRadius = 0.75;
  const girdleRadius = 1.0;
  const sides = 8;
  const girdleSides = sides * 2;

  const vertices: Point3[] = [];
  const faces: Face[] = [];

  // 0: table center
  vertices.push([0, crownHeight, 0]);

  // 1..8: table edge vertices (octagon)
  for (let i = 0; i < sides; i++) {
    const angle = (i / sides) * Math.PI * 2;
    vertices.push([
      tableRadius * Math.cos(angle),
      crownHeight,
      tableRadius * Math.sin(angle),
    ]);
  }

  // 9..16: crown break vertices (between table and girdle)
  for (let i = 0; i < sides; i++) {
    const angle = ((i + 0.5) / sides) * Math.PI * 2;
    vertices.push([
      crownRadius * Math.cos(angle),
      crownHeight * 0.4,
      crownRadius * Math.sin(angle),
    ]);
  }

  // 17..32: girdle vertices (16-gon)
  for (let i = 0; i < girdleSides; i++) {
    const angle = (i / girdleSides) * Math.PI * 2;
    vertices.push([
      girdleRadius * Math.cos(angle),
      0,
      girdleRadius * Math.sin(angle),
    ]);
  }

  // 33: culet
  vertices.push([0, -pavilionDepth, 0]);
  const culetIdx = vertices.length - 1;

  // --- Table faces: 8 triangles from center ---
  for (let i = 0; i < sides; i++) {
    faces.push([0, 1 + i, 1 + ((i + 1) % sides)]);
  }

  // --- Crown star facets: table edge -> crown break ---
  // Each table edge vertex connects to two crown break vertices
  for (let i = 0; i < sides; i++) {
    const te = 1 + i;
    const teNext = 1 + ((i + 1) % sides);
    const cb = 9 + i;
    const cbPrev = 9 + ((i - 1 + sides) % sides);

    // Star facet: triangle from table edge to two adjacent crown breaks
    faces.push([te, cbPrev, cb]);

    // Upper kite halves: table edge pair with crown break
    faces.push([te, cb, teNext]);
  }

  // --- Crown to girdle: crown break -> girdle ---
  for (let i = 0; i < sides; i++) {
    const cb = 9 + i;
    const g0 = 17 + ((i * 2 + 1) % girdleSides);
    const g1 = 17 + ((i * 2 + 2) % girdleSides);

    faces.push([cb, g0, g1]);
  }

  // --- Pavilion: girdle -> culet ---
  for (let i = 0; i < girdleSides; i++) {
    const g0 = 17 + i;
    const g1 = 17 + ((i + 1) % girdleSides);
    faces.push([g0, culetIdx, g1]);
  }

  return {
    name: "brilliant",
    description:
      "Round brilliant cut — 8-fold symmetry, the classic diamond cut",
    vertices,
    faces,
  };
}
