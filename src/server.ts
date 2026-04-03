import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getCut, listCuts } from "./gems/cuts/index";
import { getStone, listStones } from "./gems/stones";
import { renderGem } from "./renderer";
import { RenderParams } from "./types";

export function createServer(opts: { braveApiKey?: string } = {}): McpServer {
  const server = new McpServer({
    name: "scry",
    version: "1.0.0",
  });

  server.tool(
    "render_gem",
    "Render a 3D gemstone as an image. Use format 'png' for display. Call describe if any parameter names are unfamiliar.",
    {
      cut: z.string().describe("Cut name — see list_cuts"),
      stone: z.string().describe("Stone name — see list_stones"),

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
        .describe("Hex colour override"),
      shininess: z.number().min(0).max(1).optional()
        .describe("0–1"),
      refraction_index: z.number().min(1).max(3).optional()
        .describe("IOR 1–3"),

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
      color, shininess, refraction_index, proportions,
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

      const stoneMaterial = getStone(stone);
      if (!stoneMaterial) {
        return {
          content: [{ type: "text" as const, text: `Unknown stone: '${stone}'. Use list_stones.` }],
          isError: true,
        };
      }

      const params: RenderParams = {
        cut,
        stone: stoneMaterial,
        rotation,
        light: {
          position: light.position,
          color: light.color,
          intensity: light.intensity,
        },
        ambientIntensity: ambient_intensity,
        colorOverride: color,
        shininess,
        refractionIndex: refraction_index,
        proportions: proportions ? {
          tableSize: proportions.table_size,
          crownHeight: proportions.crown_height,
          pavilionDepth: proportions.pavilion_depth,
        } : undefined,
        format,
        size,
        background,
      };

      const result = renderGem(cutGeometry, params);
      const content: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mimeType: string }
      > = [];

      if (result.svg) {
        content.push({ type: "text", text: result.svg });
      }
      if (result.png) {
        content.push({
          type: "image",
          data: result.png.toString("base64"),
          mimeType: "image/png",
        });
      }

      return { content };
    }
  );

  server.tool(
    "search_images",
    "Search the web for reference images. Use this to find pictures to base a gem rendering on. Returns titles, page links, and thumbnail URLs.",
    {
      query: z.string().describe("Image search query"),
      count: z.number().int().min(1).max(200).default(5)
        .describe("Number of results to return (1–200)"),
      safesearch: z.enum(["off", "strict"]).default("strict")
        .describe("Safe search: 'strict' removes adult content, 'off' allows all legal content"),
    },
    async ({ query, count, safesearch }) => {
      const apiKey = opts.braveApiKey ?? process.env.BRAVE_SEARCH_API_KEY;
      if (!apiKey) {
        return {
          content: [{ type: "text" as const, text: "BRAVE_SEARCH_API_KEY environment variable is not set." }],
          isError: true,
        };
      }

      const url = new URL("https://api.search.brave.com/res/v1/images/search");
      url.searchParams.set("q", query);
      url.searchParams.set("count", String(count));
      url.searchParams.set("safesearch", safesearch);

      const res = await fetch(url.toString(), {
        headers: {
          "Accept": "application/json",
          "X-Subscription-Token": apiKey,
        },
      });

      if (!res.ok) {
        const body = await res.text().catch(() => "");
        return {
          content: [{ type: "text" as const, text: `Brave API error: ${res.status} ${res.statusText}\n${body}` }],
          isError: true,
        };
      }

      const data = await res.json() as {
        results?: Array<{
          title: string;
          url: string;
          source: string;
          thumbnail?: { src: string };
          properties?: { url: string; width?: number; height?: number };
        }>;
      };

      const raw = data.results ?? [];
      const embedThumbnails = process.env.SCRY_EMBED_THUMBNAILS === "1";

      const thumbnails = embedThumbnails
        ? await Promise.all(
            raw.map(async (r) => {
              const src = r.thumbnail?.src;
              if (!src) return null;
              try {
                const tr = await fetch(src);
                if (!tr.ok) return null;
                const ct = tr.headers.get("content-type") ?? "image/jpeg";
                const mimeType = ct.split(";")[0].trim();
                const buf = await tr.arrayBuffer();
                return { mimeType, data: Buffer.from(buf).toString("base64") };
              } catch {
                return null;
              }
            })
          )
        : raw.map(() => null);

      const content: Array<
        | { type: "text"; text: string }
        | { type: "image"; data: string; mimeType: string }
      > = [];

      content.push({
        type: "text",
        text: JSON.stringify(
          raw.map((r) => ({
            title: r.title,
            page_url: r.url,
            source: r.source,
            image_url: r.properties?.url ?? null,
            thumbnail_url: embedThumbnails ? null : (r.thumbnail?.src ?? null),
            width: r.properties?.width ?? null,
            height: r.properties?.height ?? null,
          })),
          null, 2
        ),
      });

      for (const thumb of thumbnails) {
        if (thumb) {
          content.push({ type: "image", data: thumb.data, mimeType: thumb.mimeType });
        }
      }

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
            cuts.map((c) => ({
              name: c.name,
              description: c.description,
              faces: c.faces.length,
              vertices: c.vertices.length,
            })),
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
            stones.map((s) => ({
              name: s.name,
              displayName: s.displayName,
              baseColor: s.baseColor,
              shininess: s.shininess,
              ior: s.ior,
            })),
            null, 2
          ),
        }],
      };
    }
  );

  return server;
}
