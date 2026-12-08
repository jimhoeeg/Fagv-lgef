/*
 * EKSEMPEL: Skolens egen proxy til AI-forklaringer (POST /api/explain).
 * - API-nøglen ligger KUN her som miljøvariabel (ANTHROPIC_API_KEY) – aldrig i browseren.
 * - Ingen logning af request-bodies, ingen cookies, ingen sporing.
 * - Rate-limit i hukommelsen.
 * - Modtager kun det anonyme objekt; ukendte felter smides væk.
 * Kør i EU-region, og sørg for databehandleraftale (DPA) med AI-leverandøren før brug. Se docs/GDPR.md.
 */
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const SYSTEM = readFileSync(resolve(here, 'prompt.da.txt'), 'utf8').trim();
const MODEL = process.env.AI_MODEL || 'claude-sonnet-5-5';
const API_URL = process.env.AI_API_URL || 'https://api.anthropic.com/v1/messages';
const ALLOWED = ['goal', 'age_band', 'education_summary', 'form_pref', 'location', 'recommended_program_ids', 'reasons_ids', 'freetext'];
const PII = [/\b\d{6}-?\d{4}\b/, /[^\s@]+@[^\s@]+\.[^\s@]+/, /(\+45[\s-]?)?\b\d{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?\d{2}\b/];
const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;
const hits = new Map(); // nøgle → tidsstempler (kun i hukommelsen)

export function rateLimited(key, now = Date.now()) {
  const list = (hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
  list.push(now);
  hits.set(key, list);
  return list.length > MAX_PER_WINDOW;
}

/** Behold kun tilladte felter med forventede typer. */
export function sanitize(body) {
  if (!body || typeof body !== 'object') return null;
  const out = {};
  for (const k of ALLOWED) if (k in body) out[k] = body[k];
  const strArr = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string' && x.length < 60);
  if (!strArr(out.recommended_program_ids ?? []) || !strArr(out.reasons_ids ?? []) || !strArr(out.education_summary ?? [])) return null;
  for (const k of ['goal', 'age_band', 'form_pref', 'location']) {
    if (out[k] != null && (typeof out[k] !== 'string' || out[k].length > 40)) return null;
  }
  if (out.freetext != null) {
    if (typeof out.freetext !== 'string' || out.freetext.length > 500 || PII.some((re) => re.test(out.freetext))) return null;
  }
  return out;
}

/** Afvis svar der nævner forløb, som ikke var i input. */
export function answerOk(text, allowedIds, allIds) {
  return !allIds.some((id) => !allowedIds.includes(id) && text.includes(id));
}

export async function explain(payload, { fetchImpl = fetch, apiKey = process.env.ANTHROPIC_API_KEY } = {}) {
  if (!apiKey) throw new Error('Mangler ANTHROPIC_API_KEY');
  const res = await fetchImpl(API_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 400,
      system: SYSTEM,
      messages: [{ role: 'user', content: `Skriv en kort forklaring til brugeren ud fra dette JSON:\n${JSON.stringify(payload)}` }],
    }),
  });
  if (!res.ok) throw new Error(`AI-tjenesten svarede ${res.status}`);
  const json = await res.json();
  return (json.content ?? []).filter((c) => c.type === 'text').map((c) => c.text).join('').trim();
}

/** Serverless-agtig handler: (request-body, klientnøgle) → { status, body } */
export async function handle(body, clientKey, opts) {
  if (rateLimited(clientKey)) return { status: 429, body: { error: 'For mange forespørgsler – prøv igen om lidt.' } };
  const payload = sanitize(body);
  if (!payload) return { status: 400, body: { error: 'Ugyldig forespørgsel.' } };
  try {
    const text = await explain(payload, opts);
    return { status: 200, body: { text } };
  } catch {
    return { status: 502, body: { error: 'Kunne ikke lave en forklaring lige nu.' } };
  }
}
