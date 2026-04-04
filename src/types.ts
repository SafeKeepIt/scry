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

/** Physical transmission properties for glTF rendering */
export interface TransmissionProperties {
  /** 0–1: how much light passes through (1 = fully transparent) */
  transmission?: number;
  /** Depth of the volume in scene units */
  thickness?: number;
  /** Hex colour of light absorbed as it travels through the volume */
  attenuationColor?: string;
  /** Distance at which attenuation colour becomes full strength */
  attenuationDistance?: number;
  /** Strength of white-light splitting into spectral colours (gem "fire") */
  dispersion?: number;
}

/** Stone material properties */
export interface StoneMaterial extends TransmissionProperties {
  name: string;
  displayName: string;
  baseColor: string;
  highlightColor: string;
  shadowColor: string;
  /** 0–1: controls steepness of shadow→highlight ramp */
  shininess: number;
  /** Index of refraction — drives ramp contrast and dispersion */
  ior: number;
}

/** Rotation angles in degrees */
export interface Rotation {
  x: number;
  y: number;
  z: number;
}

/** Light source definition */
export interface LightSource {
  position: { x: number; y: number; z: number };
  /** Hex colour string, default #ffffff */
  color: string;
  /** 0–2, default 1.0 */
  intensity: number;
}

/** Cut proportion overrides (all values 0–1, relative to girdle radius) */
export interface CutProportions {
  /** Ratio of table width to girdle diameter. Default varies by cut. */
  tableSize?: number;
  /** Crown height as fraction of girdle radius. Default varies by cut. */
  crownHeight?: number;
  /** Pavilion depth as fraction of girdle radius. Default varies by cut. */
  pavilionDepth?: number;
}

/** Output format for render_gem */
export type RenderFormat = "svg" | "png" | "both";

/** Full render request */
export interface RenderParams {
  cut: string;
  /** Resolved stone material — looked up by the server before engine call */
  stone: StoneMaterial;
  rotation: Rotation;
  /** Primary light — required */
  light: LightSource;
  /** 0–1 ambient fill intensity, default 0.15 */
  ambientIntensity: number;
  /** Override the stone's base colour */
  colorOverride?: string;
  /** Override the stone's shininess (0–1) */
  shininess?: number;
  /** Override the stone's IOR (1.0–3.0) — affects ramp contrast + dispersion */
  refractionIndex?: number;
  /** Physical transmission properties — used by glTF renderer */
  transmission?: TransmissionProperties;
  /** Cut proportion overrides */
  proportions?: CutProportions;
  /** Output format, default "svg" */
  format: RenderFormat;
  /** Output dimensions in pixels, default 200 */
  size: number;
  /** Background hex colour, default "#ffffff" */
  background: string;
}
