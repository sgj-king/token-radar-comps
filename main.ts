// Comps Radar's entrypoint (Node 22, standard library only).
//
// It scores the sealed snapshot with the radar-2 model in lib/model.ts and writes everything
// the grader reads: the ranked board, the dashboard's data, the dashboard and screenshots, and
// the dossier the judge reads, built with the vendored make.fun library.
//
//   node main.ts --input <snapshot.json|directory> --output <dir>
//
// Inside the grader's container the paths are the sealed ones: the snapshot at
// /input/snapshot.json and the outputs at /output. Outside it, pass both flags:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
// The dashboard is a static page with no network: dashboard/index.html, dashboard/app.css and
// dashboard/app.js read the data.js this program writes beside them. The screenshots are the
// dashboard's own renders, taken at 1440x900: the board, a protocol's detail view, a filtered view.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

/** How much of the dashboard's source the judge's dossier text may carry. */
const TEXT_BUDGET_BYTES = 65_536;
/** The dossier's screenshot allowance: at most four images, each at most 512 KiB. */
const SHOT_BUDGET = { max: 4, max_bytes: 524_288 };
/** The dashboard's own allowance: at most 400 files and 4 MiB. */
const DASHBOARD_BUDGET = { max_files: 400, max_bytes: 4_194_304 };
/** A screenshot's name: letters, digits and . _ -, one to 128 characters. */
const SHOT_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** The value of a `--name value` or `--name=value` argument, or its fallback. */
function option(name: string, fallback: string): string {
  const argv = process.argv;
  const at = argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < argv.length) return argv[at + 1]!;
  const joined = argv.find((a) => a.startsWith(`--${name}=`));
  return joined === undefined ? fallback : joined.slice(name.length + 3);
}

/** Stop with a message on stderr and a non-zero exit. */
function fail(message: string, code = 1): never {
  process.stderr.write(`comps radar: ${message}\n`);
  process.exit(code);
}

const here = fileURLToPath(new URL('.', import.meta.url));

const inputArg = option('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  fail(`no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input`, 2);
}
const outDir = option('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const problem = boardIssue(board, snapshot);
if (problem !== null) fail(`the model wrote a board the gate refuses: ${problem}`);

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(outDir, 'data.js'), dataScript(radar));

/** Copy a directory's regular files into `to`, skipping dotfiles, and name what moved. */
function copyDir(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const moved: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    moved.push(name);
  }
  return moved;
}

const dashboardFiles = copyDir(join(here, 'dashboard'), join(outDir, 'dashboard'));
const shotFiles = copyDir(join(here, 'screenshots'), join(outDir, 'screenshots'));
if (shotFiles.length < 3) {
  fail(`screenshots/ holds ${shotFiles.length} image${shotFiles.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view`);
}
for (const name of shotFiles) {
  if (!SHOT_NAME.test(name)) fail(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters`);
}

// The dossier is written last: the scorer rebuilds it from this output and compares bytes.
writeFileSync(
  join(outDir, 'dossier.json'),
  buildDossier(outDir, { text_max_bytes: TEXT_BUDGET_BYTES, screenshots: SHOT_BUDGET, dashboard: DASHBOARD_BUDGET }),
);

process.stdout.write(
  `comps radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.early_size} early, ${radar.live_size} live set aside)\n` +
    `comps radar: wrote ${join(outDir, 'board.json')}, ${join(outDir, 'data.js')}, ${join(outDir, 'dashboard')} (${dashboardFiles.length} files), ${join(outDir, 'screenshots')} (${shotFiles.length} images) and ${join(outDir, 'dossier.json')}\n`,
);
