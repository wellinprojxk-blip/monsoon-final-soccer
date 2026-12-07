// main.ts — the make.fun entry point. It assembles /output from the game this repo actually
// runs: the playable game/ folder, its real screenshots, and a dossier built from the sources.
//
//   node main.ts                     -> writes to /output
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The output directory itself is never removed, only the entries inside it, so the dossier and
// the playable files are rebuilt from scratch on every run and byte-identical between runs.
import { copyFile, mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const ROOT = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const CAPS = {
  text_max_bytes: 400 * 1024,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 200,
  game_max_bytes: 8 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

async function copyTree(source: string, dest: string): Promise<void> {
  const info = await stat(source).catch(() => null);
  if (!info) throw new Error(`missing ${source}`);
  if (info.isDirectory()) {
    await mkdir(dest, { recursive: true });
    const entries = (await readdir(source)).sort();
    for (const name of entries) {
      await copyTree(join(source, name), join(dest, name));
    }
    return;
  }
  await copyFile(source, dest);
}

async function main(): Promise<void> {
  await mkdir(OUT, { recursive: true });

  // Only the contents are cleared; the output directory always survives.
  for (const name of await readdir(OUT)) {
    await rm(join(OUT, name), { recursive: true, force: true });
  }

  for (const folder of ['game', 'screenshots']) {
    await copyTree(join(ROOT, folder), join(OUT, folder));
  }

  const caps = CAPS;
  const dossier = buildDossier(OUT, caps);
  await writeFile(join(OUT, 'dossier.json'), dossier);

  const text = await readFile(join(OUT, 'dossier.json'), 'utf8');
  const parsed = JSON.parse(text) as { images?: unknown[]; text?: string };
  console.log(`output:    ${OUT}`);
  console.log(`dossier:   ${dossier.length} bytes, ${parsed.images?.length ?? 0} screenshots`);
  console.log(`source:    ${(parsed.text ?? '').length} characters of game source in the dossier`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
