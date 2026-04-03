import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { getCut, listCuts } from "./gems/cuts/index";
import { getStone, listStones } from "./gems/stones";
import { renderGemToSvg } from "./renderer";

export function createServer(): McpServer {
  const server = new McpServer({
    name: "scry",
    version: "1.0.0",
  });

  server.tool(
    "render_gem",
    "Render a 3D gemstone as an SVG image",
    {
      cut: z
        .string()
        .describe("Gem cut (e.g. 'brilliant', 'cushion', 'emerald')"),
      stone: z
        .string()
        .describe("Stone type (e.g. 'diamond', 'ruby', 'emerald')"),
      rotation: z.object({
        x: z.number().default(0).describe("X rotation in degrees"),
        y: z.number().default(0).describe("Y rotation in degrees"),
        z: z.number().default(0).describe("Z rotation in degrees"),
      }),
      light_position: z.object({
        x: z.number().default(1).describe("Light X position"),
        y: z.number().default(2).describe("Light Y position"),
        z: z.number().default(3).describe("Light Z position"),
      }),
      color_override: z
        .string()
        .regex(/^#[0-9a-fA-F]{6}$/)
        .optional()
        .describe("Optional hex color override (e.g. '#FF0000')"),
    },
    async ({ cut, stone, rotation, light_position, color_override }) => {
      const cutGeometry = getCut(cut);
      if (!cutGeometry) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Unknown cut: '${cut}'. Use list_cuts to see available cuts.`,
            },
          ],
          isError: true,
        };
      }

      const stoneMaterial = getStone(stone);
      if (!stoneMaterial) {
        return {
          content: [
            {
              type: "text" as const,
              text: `Unknown stone: '${stone}'. Use list_stones to see available stones.`,
            },
          ],
          isError: true,
        };
      }

      const svg = renderGemToSvg(
        cutGeometry,
        stoneMaterial,
        rotation,
        light_position,
        color_override
      );

      return {
        content: [{ type: "text" as const, text: svg }],
      };
    }
  );

  server.tool(
    "list_cuts",
    "List all available gemstone cut types",
    {},
    async () => {
      const cuts = listCuts();
      const result = cuts.map((c) => ({
        name: c.name,
        description: c.description,
        faceCount: c.faces.length,
        vertexCount: c.vertices.length,
      }));
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  server.tool(
    "list_stones",
    "List all available stone types with colors and properties",
    {},
    async () => {
      const stones = listStones();
      const result = stones.map((s) => ({
        name: s.name,
        displayName: s.displayName,
        defaultColor: s.baseColor,
        ior: s.ior,
      }));
      return {
        content: [{ type: "text" as const, text: JSON.stringify(result, null, 2) }],
      };
    }
  );

  return server;
}
