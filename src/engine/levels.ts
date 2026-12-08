import type { Level } from './types';

/** Niveau-rækkefølge: ingen < G < FED(=D) < C < B < A */
const RANK: Record<string, number> = {
  ingen: 0,
  'basis/ingen': 0,
  basis: 0,
  G: 1,
  FED: 2,
  D: 2,
  C: 3,
  B: 4,
  A: 5,
};

export function levelRank(level: string | undefined | null): number {
  if (!level) return 0;
  const r = RANK[level.trim()];
  return r === undefined ? 0 : r;
}

export function normLevel(level: string): Level {
  const l = level.trim();
  if (l === 'basis/ingen' || l === 'basis') return 'ingen';
  return (RANK[l] !== undefined ? l : 'ingen') as Level;
}

/** Dækker niveau `have` et krav på niveau `need`? */
export function covers(have: string | undefined, need: string): boolean {
  if (!have || have === 'ingen') return false;
  return levelRank(have) >= levelRank(need);
}

/** Normaliser dansk tekst til id-form: "Idræt" → "idraet". */
export function slug(s: string): string {
  return s
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'oe')
    .replace(/å/g, 'aa')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}
