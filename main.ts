// NestLedger entry hand-in (Node 22, standard library only).
//
// The site is the app/ folder beside this file: plain static files a browser
// opens at app/index.html (ES modules + CSS, no build step, nothing loaded
// over the network). This program hands the entry in: it copies app/ and
// screenshots/ into the output directory and writes dossier.json there with
// buildDossier from the kit's vendored library, so the dossier matches what
// the scorer rebuilds from the same files, byte for byte.
//
// Locally, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p /tmp/out && MAKEFUN_OUTPUT_DIR=/tmp/out node main.ts
// Preview the site itself with: node serve.ts

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-frontend.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the site and its screenshots across. cpSync overwrites files that are
// already there, so a second run over the same output directory writes the
// same bytes as the first.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'app'), join(out, 'app'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The caps the scorer enforces: at most 4 screenshots of 256 KiB each, at
// most 993 entries in app/ and 16 MiB of app files. Only text_max_bytes
// shapes the dossier bytes; the rest make this program fail locally exactly
// where the scorer would refuse the entry.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  app_max_files: 993,
  app_max_bytes: 16777216,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const shots = readdirSync(join(out, 'screenshots')).filter((n) => !n.startsWith('.')).length;
  console.log(`main.ts: dossier.json written to ${out} (${dossier.length} bytes, ${shots} screenshots, cover first by name)`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
