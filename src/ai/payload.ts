/*
 * Det ANONYME, grovkornede objekt, der må sendes til skolens AI-proxy.
 * Sender ALDRIG støtte-/helbredsoplysninger, opholdstilladelse, navn, e-mail, telefon, CPR eller fritekst-PII.
 * Forløb, der i sig selv afslører helbred (fx HFx, HF for ordblinde), fjernes fra listen.
 */
import type { Recommendation } from '../engine/types';

export const SENSITIVE_PROGRAMS = ['hfx-3aarig', 'hf-ordblinde-3aarig', 'obu', 'sps', 'doeve'];
const SAFE_REASON = /^(goal_fit|form_fit|location_fit|tempo_time_fit|su_fit|default)(:|$)/;
const ALLOWED_EDU = [
  'afsluttet_9',
  'afsluttet_10',
  'mangler_9_10',
  'eud',
  'afbrudt_gymnasial',
  'gymnasial_eksamen',
  'videregaaende',
  'hf_enkeltfag_nogle',
  'udenlandsk',
];

export interface AiPayload {
  goal: string | null;
  age_band: string | null;
  education_summary: string[];
  form_pref: string | null;
  location: string | null;
  recommended_program_ids: string[];
  reasons_ids: string[];
}

export function buildAiPayload(rec: Recommendation): AiPayload {
  const p = rec.profile;
  const programs = rec.main.filter((m) => !SENSITIVE_PROGRAMS.includes(m.id));
  return {
    goal: p.goal ?? null,
    age_band: p.age_band ?? null,
    education_summary: (p.education ?? []).filter((e) => ALLOWED_EDU.includes(e)),
    form_pref: p.form_pref ?? null,
    location: p.location ?? null,
    recommended_program_ids: programs.map((m) => m.id),
    reasons_ids: [...new Set(programs.flatMap((m) => m.reasons.map((r) => r.id)).filter((id) => SAFE_REASON.test(id)))],
  };
}

/** AI-forklaring bruges kun, når det øverste forslag ikke i sig selv afslører helbredsoplysninger. */
export function aiAllowed(rec: Recommendation): boolean {
  return rec.main.length > 0 && !SENSITIVE_PROGRAMS.includes(rec.main[0].id);
}

const PII = [/\b\d{6}-?\d{4}\b/, /[^\s@]+@[^\s@]+\.[^\s@]+/, /(\+45[\s-]?)?\b\d{2}[\s-]?\d{2}[\s-]?\d{2}[\s-]?\d{2}\b/];

/** Fritekst: afvis hvis den ligner CPR, e-mail eller telefonnummer. */
export function freetextHasPii(text: string): boolean {
  return PII.some((re) => re.test(text));
}
