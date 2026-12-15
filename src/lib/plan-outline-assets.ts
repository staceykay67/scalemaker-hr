import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FILES = {
  regular: "Montserrat-Regular.ttf",
  medium: "Montserrat-Medium.ttf",
  semibold: "Montserrat-SemiBold.ttf",
  bold: "Montserrat-Bold.ttf",
  logo: "logo.png",
} as const;

export type PlanOutlineAssets = {
  regular: Buffer;
  medium: Buffer;
  semibold: Buffer;
  bold: Buffer;
  logo: Buffer;
};

function assetDirs(): string[] {
  const dirs = [join(process.cwd(), "src/assets/plan-outline")];
  try {
    dirs.unshift(join(dirname(fileURLToPath(import.meta.url)), "../assets/plan-outline"));
  } catch {
    // Bundled server code may not expose import.meta.url as a file path.
  }
  return dirs;
}

export function planOutlineAssetDir(): string {
  const dir = assetDirs().find((candidate) => existsSync(join(candidate, FILES.regular)));
  if (!dir) {
    throw new Error("Plan outline fonts were not found.");
  }
  return dir;
}

export function loadPlanOutlineAssets(): PlanOutlineAssets {
  const dir = planOutlineAssetDir();
  const logoPath = join(dir, FILES.logo);
  if (!existsSync(logoPath)) {
    throw new Error("Plan outline logo was not found.");
  }
  return {
    regular: readFileSync(join(dir, FILES.regular)),
    medium: readFileSync(join(dir, FILES.medium)),
    semibold: readFileSync(join(dir, FILES.semibold)),
    bold: readFileSync(join(dir, FILES.bold)),
    logo: readFileSync(logoPath),
  };
}
