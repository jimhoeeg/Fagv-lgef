// Efter build: kopiér data, fonte og demo-sider til dist/ og tjek bundlens størrelse og indhold.
import { cpSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, 'dist');
const ai = process.argv[2] === 'ai';
mkdirSync(resolve(dist, 'fonts'), { recursive: true });
for (const w of [400, 500, 600, 700]) {
  cpSync(
    resolve(root, `node_modules/@fontsource/inter/files/inter-latin-${w}-normal.woff2`),
    resolve(dist, `fonts/inter-latin-${w}-normal.woff2`),
  );
}
cpSync(resolve(root, 'node_modules/@fontsource/inter/LICENSE'), resolve(dist, 'fonts/LICENSE-Inter.txt'));
for (const f of ['vestegnen.json', 'matching-rules.json', 'matching-config.json']) {
  cpSync(resolve(root, 'data', f), resolve(dist, f));
}
for (const f of ['index.html', 'embed.html']) {
  const html = readFileSync(resolve(root, 'demo', f), 'utf8')
    .replace(/<script type="module" src="[^"]*src\/main\.ts"><\/script>/, '<script src="./vucv-matchmaker.js" defer></script>')
    .replace(/data-src="[^"]*vestegnen\.json"/g, 'data-src="./vestegnen.json"');
  writeFileSync(resolve(dist, f), html);
}

const file = resolve(dist, ai ? 'vucv-matchmaker.ai.js' : 'vucv-matchmaker.js');
const js = readFileSync(file);
const data = readFileSync(resolve(root, 'data/vestegnen.json'));
const total = gzipSync(js).length;
const dataGz = gzipSync(data).length;
const code = total - dataGz; // groft: koden uden den indlejrede reservekopi af data
console.log(`Bundle: ${(js.length / 1024).toFixed(1)} KB, gzip ${(total / 1024).toFixed(1)} KB (heraf data-reservekopi ca. ${(dataGz / 1024).toFixed(1)} KB, kode ca. ${(code / 1024).toFixed(1)} KB)`);
if (code > 60 * 1024) {
  console.error('FEJL: Koden er over 60 KB gzip.');
  process.exit(1);
}
if (!ai) {
  const text = js.toString('utf8');
  const markers = ['/api/explain', 'consent_check', 'Forklaring skrevet af AI', 'freetextHasPii', 'SENSITIVE_PROGRAMS'];
  const found = markers.filter((m) => text.includes(m));
  if (found.length) {
    console.error(`FEJL: AI-kode fundet i bundlen selvom AI er slået fra: ${found.join(', ')}`);
    process.exit(1);
  }
  console.log('OK: Ingen AI-kode i bundlen.');
}
if (!existsSync(resolve(dist, 'index.html'))) process.exit(1);
