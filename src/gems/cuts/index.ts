import { CutGeometry, CutProportions } from "../../types";
import { createBrilliantCut } from "./brilliant";
import { createCushionCut } from "./cushion";
import { createEmeraldCut } from "./emerald";

type CutFactory = (p?: CutProportions) => CutGeometry;

const CUTS: Record<string, CutFactory> = {
  brilliant: createBrilliantCut,
  cushion: createCushionCut,
  emerald: createEmeraldCut,
};

export function getCut(name: string, proportions?: CutProportions): CutGeometry | undefined {
  const factory = CUTS[name.toLowerCase()];
  return factory ? factory(proportions) : undefined;
}

export function listCuts(): CutGeometry[] {
  return Object.values(CUTS).map((factory) => factory());
}
