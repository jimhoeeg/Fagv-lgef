import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { MatchingConfig, Rule, VucvData, Answers } from '../../src/engine';
import { recommend } from '../../src/engine';

const root = resolve(__dirname, '../..');
export const data = JSON.parse(readFileSync(resolve(root, 'data/vestegnen.json'), 'utf8')) as VucvData;
export const rules = JSON.parse(readFileSync(resolve(root, 'data/matching-rules.json'), 'utf8')) as Rule[];
export const config = JSON.parse(readFileSync(resolve(root, 'data/matching-config.json'), 'utf8')) as MatchingConfig;
export const TODAY = new Date('2026-12-08T12:00:00');

export function run(answers: Answers) {
  return recommend(data, rules, config, answers, { today: TODAY });
}

export function byId(rec: ReturnType<typeof run>, id: string) {
  const r = rec.all.find((x) => x.id === id);
  if (!r) throw new Error(`Program ${id} findes ikke i resultatet`);
  return r;
}
