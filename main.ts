// Emberfall Tactics hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from this repository into the output
// directory and writes dossier.json there with the kit's buildDossier,
// exactly as the make.fun gate will rebuild and compare it.
import { cpSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

// Caps mirror the bounty gate: 4 screenshots of 256 KiB, 993 game entries,
// 48 MiB of game files and a 160 KiB dossier text budget.
const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";

mkdirSync(outDir, { recursive: true });

for (const part of ["game", "screenshots"]) {
  const from = join(repoRoot, part);
  if (!existsSync(from)) throw new Error("missing " + part + "/ beside main.ts");
  cpSync(from, join(outDir, part), { recursive: true });
}

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, "dossier.json"), dossier);
console.log("emberfall: wrote game/, screenshots/ and dossier.json (" +
  Buffer.byteLength(dossier) + " bytes) to " + outDir);
