// npm run validate – tjekker data/vestegnen.json, matching-rules.json og matching-config.json.
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validateAll } from './validate-lib.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'data');
const load = (f) => {
  try {
    return JSON.parse(readFileSync(resolve(root, f), 'utf8'));
  } catch (e) {
    console.error(`✖ ${f} kan ikke læses som JSON: ${e.message}\n  Tip: Tjek for manglende komma, anførselstegn eller klammer omkring det sted, fejlen nævner.`);
    process.exit(1);
  }
};
const { errors, warnings } = validateAll({
  schema: load('schema.json'),
  data: load('vestegnen.json'),
  rules: load('matching-rules.json'),
  config: load('matching-config.json'),
});
const verbose = process.argv.includes('--alle');
if (warnings.length) {
  console.log(`Bemærkninger (${warnings.length}) – ikke fejl:`);
  for (const w of verbose ? warnings : warnings.slice(0, 8)) console.log(`  • ${w}`);
  if (!verbose && warnings.length > 8) console.log(`  … og ${warnings.length - 8} flere (kør: npm run validate -- --alle)`);
}
if (errors.length) {
  console.error(`\n✖ Fandt ${errors.length} fejl:`);
  for (const e of errors) console.error(`  • ${e}`);
  process.exit(1);
}
console.log('\n✔ Datafilerne er i orden.');
