// Bygger mappen site/ til GitHub Pages: widgetten, data og fonte.
// Kør: npm run build:site – og commit site/ bagefter. index.html i roden viser siden.
import { cpSync, mkdirSync, rmSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const site = resolve(root, 'site');
rmSync(site, { recursive: true, force: true });
mkdirSync(site, { recursive: true });
for (const f of ['vucv-matchmaker.js', 'vestegnen.json', 'matching-rules.json', 'matching-config.json', 'fonts']) {
  cpSync(resolve(dist, f), resolve(site, f), { recursive: true });
}
console.log('site/ er klar. Commit den, så opdaterer GitHub Pages siden.');
