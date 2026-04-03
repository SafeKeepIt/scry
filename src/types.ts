/** A 3D point as [x, y, z] tuple */
export type Point3 = [number, number, number];

/** A triangular face as three vertex indices */
export type Face = [number, number, number];

/** Gem cut geometry definition */
export interface CutGeometry {
  name: string;
  description: string;
  vertices: Point3[];
  faces: Face[];
}

/** Stone material properties */
export interface StoneMaterial {
  name: string;
  displayName: string;
  baseColor: string;
  highlightColor: string;
  shadowColor: string;
  shininess: number;
  ior: number;
}

/** Rotation angles in degrees */
export interface Rotation {
  x: number;
  y: number;
  z: number;
}

/** Light position in 3D space */
export interface LightPosition {
  x: number;
  y: number;
  z: number;
}

/** Parameters for rendering a gem */
export interface RenderParams {
  cut: string;
  stone: string;
  rotation: Rotation;
  lightPosition: LightPosition;
  colorOverride?: string;
}
