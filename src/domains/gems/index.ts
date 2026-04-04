import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { Logger } from "pino";
import { getCut, listCuts } from "./cuts/index";
import { getStone, listStones } from "./stones";
import { renderGem } from "../../renderer";
import { RenderParams, StoneMaterial } from "../../types";

function hexToRgb(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
}

function syntheticStone(
  name: string, baseColor: string, shininess: number, ior: number,
  highlightOverride?: string, shadowOverride?: string,
): StoneMaterial {
  const [r, g, b] = hexToRgb(baseColor);
  const highlightColor = highlightOverride ?? rgbToHex(
    Math.round(r + (255 - r) * 0.5),
    Math.round(g + (255 - g) * 0.5),
    Math.round(b + (255 - b) * 0.5),
  );
  const shadowColor = shadowOverride ?? rgbToHex(
    Math.round(r * 0.45),
    Math.round(g * 0.45),
    Math.round(b * 0.45),
  );
  return { name, displayName: name, baseColor, highlightColor, shadowColor, shininess, ior };
}

const glossary: Record<string, string> = {
  cut: "The shape the gem has been carved into — e.g. a brilliant cut is round with triangular facets, an emerald cut is rectangular with step-like facets.",
  stone: "The type of gem material, which sets the default colour, shininess, and sparkle.",
  rotation: "How the gem is turned in space before rendering.",
  "rotation.x": "Pitch — tilts the gem toward or away from the viewer. Positive tilts the top away.",
  "rotation.y": "Yaw — spins the gem left or right when viewed from above. Positive spins right.",
  "rotation.z": "Roll — rotates the gem clockwise or counter-clockwise. Positive rolls clockwise.",
  light: "The main light source shining on the gem.",
  "light.position": "Where the light is in 3D space relative to the gem.",
  "light.position.x": "Left-right position of the light. Negative is to the left, positive to the right.",
  "light.position.y": "Up-down position of the light. Negative is below the gem, positive is above.",
  "light.position.z": "How far in front of the gem the light is. Higher values move it further forward.",
  "light.color": "The colour of the light. Warm light (#ffe4b5) gives a golden feel; cool light (#b5d5ff) gives a cold or moonlit feel.",
  "light.intensity": "How bright the main light is. 0 is off, 1 is normal, 2 is very bright.",
  ambient_intensity: "How much soft fill light reaches the shadowed parts of the gem. Low values give dramatic dark shadows; high values make the gem look evenly lit and flat.",
  color: "Overrides the gem's base colour. Expressed as a hex code like #ff0000 for red.",
  shininess: "How polished and reflective the surface looks. 0 is chalky and matte; 1 is mirror-like and highly reflective.",
  refraction_index: "How much the gem bends and splits light into colours — this controls sparkle and colour dispersion. 1.5 is similar to glass, 2.4 is similar to diamond, 3 is very intense.",
  proportions: "The physical shape ratios of the gem, independent of its cut style.",
  table_size: "How wide the flat top face of the gem is, as a fraction of the total width. Small values (0.1) give a tiny top and a more pointed look; large values (0.9) make the gem mostly flat on top.",
  crown_height: "How tall the upper part of the gem is (above the widest point). Larger values make it taller and more dramatic.",
  pavilion_depth: "How deep the lower pointed part of the gem goes (below the widest point). Larger values make the gem more elongated underneath.",
  format: "The output format. Use 'png' to get an image you can display, 'svg' for a scalable vector file, or 'both' for both.",
  size: "The width and height of the rendered image in pixels.",
  background: "The background colour behind the gem, as a hex code.",
};

export function register(server: McpServer, logger: Logger): void {
  const log = logger.child({ name: "scry.domain.gems" });
  server.tool(
    "render_gem",
    "Render a 3D gemstone as an image. Use format 'png' for display. For unknown stones, pass the stone name plus color and refraction_index to render a custom gem.",
    {
      cut: z.string().describe("Cut style, e.g. 'brilliant'"),
      stone: z.string().describe("Stone type, e.g. 'diamond'"),

      rotation: z.object({
        x: z.number().default(0).describe("Pitch in degrees"),
        y: z.number().default(0).describe("Yaw in degrees"),
        z: z.number().default(0).describe("Roll in degrees"),
      }).default({}),

      light: z.object({
        position: z.object({
          x: z.number().default(1).describe("X position"),
          y: z.number().default(2).describe("Y position"),
          z: z.number().default(3).describe("Z position"),
        }).default({}),
        color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff")
          .describe("Hex colour"),
        intensity: z.number().min(0).max(2).default(1.0)
          .describe("0–2"),
      }).default({}),

      ambient_intensity: z.number().min(0).max(1).default(0.15)
        .describe("0–1"),

      color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
        .describe("Base hex colour"),
      highlight_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
        .describe("Highlight hex colour"),
      shadow_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
        .describe("Shadow hex colour"),
      shininess: z.number().min(0).max(1).optional()
        .describe("0–1"),
      refraction_index: z.number().min(1).max(3).optional()
        .describe("IOR 1–3"),

      transmission: z.object({
        transmission: z.number().min(0).max(1).optional()
          .describe("0–1, 1 = fully transparent"),
        thickness: z.number().min(0).optional()
          .describe("Volume depth in scene units"),
        attenuation_color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional()
          .describe("Hex colour absorbed through the volume"),
        attenuation_distance: z.number().min(0).optional()
          .describe("Distance for full attenuation"),
        dispersion: z.number().min(0).max(1).optional()
          .describe("Spectral colour splitting — gem fire"),
      }).optional(),

      proportions: z.object({
        table_size: z.number().min(0.1).max(0.9).optional()
          .describe("0.1–0.9"),
        crown_height: z.number().min(0.05).max(0.8).optional()
          .describe("0.05–0.8"),
        pavilion_depth: z.number().min(0.3).max(1.5).optional()
          .describe("0.3–1.5"),
      }).optional(),

      format: z.enum(["svg", "png", "both"]).default("svg")
        .describe("svg | png | both"),
      size: z.number().int().min(64).max(2048).default(200)
        .describe("Pixels"),
      background: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#ffffff")
        .describe("Hex colour"),
    },
    async ({
      cut, stone, rotation, light, ambient_intensity,
      color, highlight_color, shadow_color, shininess, refraction_index, transmission, proportions,
      format, size, background,
    }) => {
      const cutGeometry = getCut(cut, proportions ? {
        tableSize: proportions.table_size,
        crownHeight: proportions.crown_height,
        pavilionDepth: proportions.pavilion_depth,
      } : undefined);

      if (!cutGeometry) {
        return {
          content: [{ type: "text" as const, text: `Unknown cut: '${cut}'. Use list_cuts.` }],
          isError: true,
        };
      }

      let stoneMaterial = getStone(stone);
      let colorOverride = color;

      if (!stoneMaterial) {
        if (!color) {
          log.warn({ stone }, "Unknown stone, no color provided");
          return {
            content: [{ type: "text" as const, text: `Unknown gem: '${stone}'. Provide color to render a custom stone.` }],
          };
        }
        log.debug({ stone, color }, "Unknown stone — synthesising material");
        stoneMaterial = syntheticStone(stone, color, shininess ?? 0.75, refraction_index ?? 1.65, highlight_color, shadow_color);
        colorOverride = undefined;
      }

      const params: RenderParams = {
        cut,
        stone: stoneMaterial,
        rotation,
        light: { position: light.position, color: light.color, intensity: light.intensity },
        ambientIntensity: ambient_intensity,
        colorOverride,
        shininess,
        refractionIndex: refraction_index,
        transmission: transmission ? {
          transmission: transmission.transmission,
          thickness: transmission.thickness,
          attenuationColor: transmission.attenuation_color,
          attenuationDistance: transmission.attenuation_distance,
          dispersion: transmission.dispersion,
        } : undefined,
        proportions: proportions ? {
          tableSize: proportions.table_size,
          crownHeight: proportions.crown_height,
          pavilionDepth: proportions.pavilion_depth,
        } : undefined,
        format,
        size,
        background,
      };

      log.debug({ stone: stoneMaterial.name, cut, format }, "rendering gem");
      const result = renderGem(cutGeometry, params, "threejs", log);
      const content: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mimeType: string }
      > = [];

      if (result.svg) content.push({ type: "text", text: result.svg });
      if (result.png) content.push({ type: "image", data: result.png.toString("base64"), mimeType: "image/png" });

      return { content };
    }
  );

  server.tool(
    "describe",
    "Explains any render_gem parameter in plain language. Call this when a parameter name or value is unfamiliar.",
    {
      terms: z.array(z.string()).describe("Parameter names to explain, e.g. ['refraction_index', 'pavilion_depth']"),
    },
    async ({ terms }) => {
      const result: Record<string, string> = {};
      for (const term of terms) {
        result[term] = glossary[term.toLowerCase()] ?? `No description available for '${term}'.`;
      }
      return { content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }] };
    }
  );

  server.tool(
    "list_cuts",
    "List the available gem shapes (cuts). Call this before render_gem if you're not sure what shapes are available.",
    {},
    async () => {
      const cuts = listCuts();
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify(
            cuts.map((c) => ({ name: c.name, description: c.description, faces: c.faces.length, vertices: c.vertices.length })),
            null, 2
          ),
        }],
      };
    }
  );

  server.tool(
    "list_stones",
    "List the available stone types with their default colours and surface properties. Call this before render_gem if you're not sure what stones are available.",
    {},
    async () => {
      const stones = listStones();
      return {
        content: [{
          type: "text" as const,
          text: JSON.stringify(
            stones.map((s) => ({ name: s.name, displayName: s.displayName, baseColor: s.baseColor, shininess: s.shininess, ior: s.ior })),
            null, 2
          ),
        }],
      };
    }
  );
}
