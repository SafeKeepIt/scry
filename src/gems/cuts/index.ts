import { CutGeometry } from "../../types";
import { createBrilliantCut } from "./brilliant";
import { createCushionCut } from "./cushion";
import { createEmeraldCut } from "./emerald";

const CUTS: Record<string, () => CutGeometry> = {
  brilliant: createBrilliantCut,
  cushion: createCushionCut,
  emerald: createEmeraldCut,
};

export function getCut(name: string): CutGeometry | undefined {
  const factory = CUTS[name.toLowerCase()];
  return factory ? factory() : undefined;
}

export function listCuts(): CutGeometry[] {
  return Object.values(CUTS).map((factory) => factory());
}
