import { StoneMaterial } from "../types";

const STONES: Record<string, StoneMaterial> = {
  diamond: {
    name: "diamond",
    displayName: "Diamond",
    baseColor: "#E8E8F0",
    highlightColor: "#FFFFFF",
    shadowColor: "#B8B8D0",
    shininess: 0.95,
    ior: 2.42,
  },
  ruby: {
    name: "ruby",
    displayName: "Ruby",
    baseColor: "#E31837",
    highlightColor: "#FF6B81",
    shadowColor: "#8B0020",
    shininess: 0.85,
    ior: 1.77,
  },
  emerald: {
    name: "emerald",
    displayName: "Emerald",
    baseColor: "#046A38",
    highlightColor: "#50C878",
    shadowColor: "#003820",
    shininess: 0.75,
    ior: 1.58,
  },
};

export function getStone(name: string): StoneMaterial | undefined {
  return STONES[name.toLowerCase()];
}

export function listStones(): StoneMaterial[] {
  return Object.values(STONES);
}
