// Validering af datafilerne med danske, forståelige fejlbeskeder. Bruges af `npm run validate` og af testene.
import Ajv from 'ajv';

const typeNames = { string: 'tekst', number: 'et tal', integer: 'et helt tal', boolean: 'ja/nej (true/false)', array: 'en liste', object: 'et objekt', null: 'tom (null)' };
const LEVELS = { ingen: 0, 'basis/ingen': 0, G: 1, FED: 2, D: 2, C: 3, B: 4, A: 5 };

/** Beskriv hvor i filen en fejl er, fx «Faget 'psykologi-c-b'». */
function where(file, path, root) {
  const parts = path.split('/').filter(Boolean);
  const names = { subjects: 'Faget', programs: 'Programmet', profession_packages: 'Pakken', goal_map: 'Målet' };
  if (file === 'matching-rules.json' && parts.length) {
    const r = root[Number(parts[0])];
    const rest = parts.slice(1).join('.');
    return `Reglen '${r?.id ?? parts[0]}'${rest ? ` (felt ${rest})` : ''}`;
  }
  if (names[parts[0]] && parts.length >= 2) {
    const item = root[parts[0]][Number(parts[1])];
    const id = item?.id ?? item?.goal ?? `nr. ${Number(parts[1]) + 1}`;
    const rest = parts.slice(2).join('.');
    return `${names[parts[0]]} '${id}'${rest ? ` (felt ${rest})` : ''}`;
  }
  return parts.length ? `Feltet '${parts.join('.')}'` : 'Filen';
}

function danish(file, e, root) {
  const w = where(file, e.instancePath, root);
  switch (e.keyword) {
    case 'required':
      return `${w} mangler feltet '${e.params.missingProperty}'`;
    case 'type':
      return `${w} skal være ${[].concat(e.params.type).map((t) => typeNames[t] ?? t).join(' eller ')}`;
    case 'enum':
      return `${w} har en ugyldig værdi. Tilladt: ${e.params.allowedValues.join(', ')}`;
    case 'pattern':
      return `${w} har et ugyldigt format (fx en adresse der ikke starter med https:// eller en dato der ikke er ÅÅÅÅ-MM-DD)`;
    case 'minItems':
      return `${w} skal have mindst ${e.params.limit} element(er)`;
    case 'maxItems':
      return `${w} må højst have ${e.params.limit} element(er)`;
    case 'minLength':
      return `${w} er for kort eller tom`;
    case 'minimum':
    case 'maximum':
      return `${w} skal være ${e.keyword === 'minimum' ? 'mindst' : 'højst'} ${e.params.limit}`;
    case 'oneOf':
      return `${w} er ikke en gyldig betingelse (brug all, any, not eller field+op)`;
    default:
      return `${w}: ${e.message}`;
  }
}

export function validateAll({ schema, data, rules, config }) {
  const errors = [];
  const warnings = [];
  const ajv = new Ajv({ allErrors: true, strict: false });
  ajv.addSchema(schema);
  for (const [file, ref, value] of [
    ['vestegnen.json', 'vestegnen', data],
    ['matching-rules.json', 'rules', rules],
    ['matching-config.json', 'config', config],
  ]) {
    const v = ajv.getSchema(`${schema.$id}#/$defs/${ref}`);
    if (!v(value)) {
      const seen = new Set();
      for (const e of v.errors) {
        if (e.keyword === 'if') continue;
        const msg = `${file}: ${danish(file, e, value)}`;
        if (!seen.has(msg)) errors.push(msg), seen.add(msg);
      }
    }
  }
  if (errors.length) return { errors, warnings };

  // Dubletter
  const dup = (list, what, key = 'id') => {
    const seen = new Set();
    for (const x of list) {
      if (seen.has(x[key])) errors.push(`${what} '${x[key]}' findes to gange – id'er skal være unikke`);
      seen.add(x[key]);
    }
  };
  dup(data.programs, 'Programmet');
  dup(data.subjects, 'Faget');
  dup(data.profession_packages, 'Pakken');
  dup(rules, 'Reglen');

  const programIds = new Set(data.programs.map((p) => p.id));
  const goalNames = new Set(data.goal_map.map((g) => g.goal));

  // goal_map → programmer
  for (const g of data.goal_map) {
    for (const [pid] of g.routes) {
      if (!programIds.has(pid)) errors.push(`Målet '${g.goal}' peger på programmet '${pid}', som ikke findes i programs`);
    }
  }
  // Regler → programmer
  for (const r of rules) {
    if (r.program !== '*' && !programIds.has(r.program)) errors.push(`Reglen '${r.id}' gælder programmet '${r.program}', som ikke findes`);
  }
  // Konfiguration → programmer og mål
  const roles = config.program_roles ?? {};
  for (const key of ['candidates', 'supplements_always_shown_as_info', 'supplements_when_relevant', 'not_offered', 'never_recommend']) {
    for (const pid of roles[key] ?? []) if (!programIds.has(pid)) errors.push(`Konfigurationen (program_roles.${key}) nævner programmet '${pid}', som ikke findes`);
  }
  for (const [gid, name] of Object.entries(config.goal_id_to_goal_map ?? {})) {
    if (!goalNames.has(name)) errors.push(`Konfigurationen kobler målet '${gid}' til '${name}', som ikke findes i goal_map`);
  }
  for (const pid of Object.keys(config.program_attributes ?? {})) {
    if (!pid.startsWith('_') && !programIds.has(pid)) errors.push(`Konfigurationen (program_attributes) nævner programmet '${pid}', som ikke findes`);
  }
  for (const [, pkg] of config.ea_educations?.list ?? []) {
    if (pkg && !data.profession_packages.some((p) => p.id === pkg)) errors.push(`Konfigurationen (ea_educations) nævner pakken '${pkg}', som ikke findes`);
  }
  // Vægte summer til 100
  const sum = Object.values(config.weights).reduce((a, b) => a + b, 0);
  if (sum !== 100) errors.push(`Vægtene i matching-config.json (weights) summerer til ${sum} – de skal summere til 100`);
  // Programmer markeret "udbydes ikke" skal stå i not_offered
  for (const p of data.programs) {
    if (p.offered === false && !(roles.not_offered ?? []).includes(p.id))
      warnings.push(`Programmet '${p.id}' udbydes ikke (offered: false) – overvej at tilføje det til program_roles.not_offered`);
  }

  // Fagkæder: et fag der starter på et niveau skal kunne nås fra et andet fag i samme familie
  for (const s of data.subjects) {
    if (LEVELS[s.til_niveau] <= LEVELS[s.fra_niveau]) errors.push(`Faget '${s.id}' går fra ${s.fra_niveau} til ${s.til_niveau} – slutniveauet skal være højere`);
    if (LEVELS[s.fra_niveau] > 0) {
      const reach = data.subjects.some((o) => o.familie === s.familie && o.id !== s.id && LEVELS[o.til_niveau] >= LEVELS[s.fra_niveau]);
      if (!reach) warnings.push(`Faget '${s.id}' starter på ${s.fra_niveau}, men ingen andre fag i familien '${s.familie}' fører op til ${s.fra_niveau}`);
    }
  }

  // Adresser: fag, pakker og programsider skal ligge på vucv.dk eller tilmeld.vucv.dk
  const own = (u) => /^https:\/\/(tilmeld\.)?vucv\.dk\//.test(u);
  for (const s of data.subjects) {
    for (const k of ['url', 'tilmeld']) if (!own(s[k])) errors.push(`Faget '${s.id}' har en adresse i '${k}', der ikke starter med https://vucv.dk/ eller https://tilmeld.vucv.dk/`);
  }
  for (const p of data.profession_packages) {
    for (const k of ['url', 'signup_url']) if (!own(p[k])) errors.push(`Pakken '${p.id}' har en adresse i '${k}', der ikke starter med https://vucv.dk/ eller https://tilmeld.vucv.dk/`);
  }
  for (const p of data.programs) {
    for (const [k, u] of [['url', p.url], ['urls.page', p.urls?.page]]) {
      if (u && !own(u)) errors.push(`Programmet '${p.id}' har en adresse i '${k}', der ikke starter med https://vucv.dk/`);
    }
  }
  // Øvrige eksterne links (ikke en fejl, men vis dem så de kan tjekkes)
  const walk = (o, path) => {
    if (path[0] === 'external_requirements') return;
    if (typeof o === 'string') {
      for (const m of o.match(/https?:\/\/[^\s)'",]+/g) ?? []) if (!own(m)) warnings.push(`Eksternt link i ${path.join('.')}: ${m}`);
    } else if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) walk(v, [...path, k]);
  };
  walk(data, []);

  // Datoaldring
  const age = Math.floor((Date.now() - new Date(`${data.meta.retrieved}T00:00:00`).getTime()) / 86400000);
  if (age > (config.staleness_warning_days ?? 180)) warnings.push(`Data er ${age} dage gamle (meta.retrieved = ${data.meta.retrieved}) – opdatér dem`);

  return { errors, warnings };
}
