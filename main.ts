// Lantern Deep — entry program for the make.fun maze competition.
//
// Copies the static game and its screenshots into the output directory
// (MAKEFUN_OUTPUT_DIR when set, otherwise /output) and writes the entry
// dossier next to them using the kit's own buildDossier. The copy walks
// both trees in sorted order and writes no timestamps of its own, so two
// runs over the same inputs produce byte-identical output.

import { copyFileSync, existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// Every regular file under `root`, as paths relative to `root`, sorted so
// the copy order never depends on filesystem enumeration order.
function listFiles(root: string, prefix = ''): string[] {
  const found: string[] = [];
  for (const name of readdirSync(join(root, prefix)).sort()) {
    const rel = prefix ? `${prefix}/${name}` : name;
    const info = statSync(join(root, rel));
    if (info.isDirectory()) found.push(...listFiles(root, rel));
    else if (info.isFile()) found.push(rel);
  }
  return found.sort();
}

function copyTree(from: string, to: string): number {
  let copied = 0;
  for (const rel of listFiles(from)) {
    const target = join(to, rel);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(from, rel), target);
    copied += 1;
  }
  return copied;
}

for (const part of ['game', 'screenshots']) {
  const source = join(here, part);
  if (!existsSync(source)) throw new Error(`missing ${part}/ next to main.ts`);
}

// Start from a clean slate for the parts we own, so stale files from an
// earlier run can never leak into the dossier.
mkdirSync(outDir, { recursive: true });
for (const part of ['game', 'screenshots']) {
  rmSync(join(outDir, part), { recursive: true, force: true });
}
rmSync(join(outDir, 'dossier.json'), { force: true });

const gameFiles = copyTree(join(here, 'game'), join(outDir, 'game'));
const shotFiles = copyTree(join(here, 'screenshots'), join(outDir, 'screenshots'));

const dossier = buildDossier(outDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outDir, 'dossier.json'), dossier);

console.log(`lantern-deep: ${gameFiles} game files, ${shotFiles} screenshots, dossier ${dossier.length} bytes -> ${outDir}`);
