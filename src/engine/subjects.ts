/*
 * Lag 3: fag- og niveauvælger. Finder den korteste kæde af kurser
 * (familie, fra_niveau → til_niveau) og laver fagplaner for forløbene.
 */
import type {
  CourseInfo,
  Level,
  MatchingConfig,
  Profile,
  ReqItem,
  Subject,
  SubjectLine,
  SubjectPlan,
  VucvData,
} from './types';
import { covers, levelRank, normLevel, slug } from './levels';
import { passedLevel } from './profile';
import * as da from '../i18n/da.json';

const T = da.engine;

/** Korteste kæde af kurser fra `current` til mindst `target` i en familie. null = ingen kæde. */
export function resolveChain(
  subjects: Subject[],
  familie: string,
  target: string,
  current: string = 'ingen',
): Subject[] | null {
  const targetRank = levelRank(target);
  const startRank = levelRank(current);
  if (startRank >= targetRank) return [];
  const courses = subjects.filter((s) => s.familie === familie);
  // BFS over niveauer
  type Node = { rank: number; path: Subject[] };
  const queue: Node[] = [{ rank: startRank, path: [] }];
  const seen = new Set<number>([startRank]);
  while (queue.length) {
    const node = queue.shift()!;
    // Foretræk kurser der starter præcis på nuværende niveau, derefter højere slutniveau
    const options = courses
      .filter((c) => levelRank(c.fra_niveau) <= node.rank && levelRank(c.til_niveau) > node.rank)
      .sort(
        (a, b) =>
          levelRank(b.fra_niveau) - levelRank(a.fra_niveau) ||
          // tag ikke højere end nødvendigt, hvis begge når målet
          Math.abs(levelRank(a.til_niveau) - targetRank) - Math.abs(levelRank(b.til_niveau) - targetRank) ||
          a.id.localeCompare(b.id),
      );
    for (const c of options) {
      const r = levelRank(c.til_niveau);
      const path = [...node.path, c];
      if (r >= targetRank) return path;
      if (!seen.has(r)) {
        seen.add(r);
        queue.push({ rank: r, path });
      }
    }
  }
  return null;
}

function nextKursusdage(data: VucvData, s: Subject, today: Date): string[][] | undefined {
  if (!s.kursusdage) return undefined;
  const norm = (x: string) => x.toLowerCase().replace(/\s+/g, '').replace(/–/g, '-');
  const title = norm(s.titel);
  const rows = data.kursusdage_e_learning.filter((r) => norm(r[1]).startsWith(title) || title.startsWith(norm(r[1])));
  const upcoming = rows.filter((r) => {
    const m = /(\d{2})\.(\d{2})\.(\d{2})\s*$/.exec(r[3]) ?? /(\d{2})\.(\d{2})\.(\d{2})/.exec(r[3]);
    if (!m) return true;
    const d = new Date(2000 + Number(m[3]), Number(m[2]) - 1, Number(m[1]));
    return d >= today;
  });
  return upcoming.slice(0, 4);
}

export function courseInfo(
  data: VucvData,
  s: Subject,
  profile: Profile,
  config: MatchingConfig,
  today: Date,
): CourseInfo {
  const have = passedLevel(profile, s.familie, config);
  const su_note = have && covers(have, s.til_niveau) ? T.su_already_passed : undefined;
  return {
    id: s.id,
    titel: s.titel,
    niveau: `${normLevel(s.fra_niveau) === 'ingen' ? '0' : s.fra_niveau}–${s.til_niveau}`,
    former: s.former,
    hold_sted: s.hold_sted,
    hold_start: s.hold_start,
    kun: s.kun,
    timer: s.timer_vejledende,
    url: s.url,
    tilmeld: s.tilmeld,
    kursusdage: nextKursusdage(data, s, today),
    su_note,
    verified: s.verified === true,
  };
}

function familyName(config: MatchingConfig, familie: string): string {
  return config.subject_family_names[familie] ?? familie;
}

export function subjectLine(
  data: VucvData,
  config: MatchingConfig,
  profile: Profile,
  familie: string,
  niveau: Level,
  today: Date,
  labelOverride?: string,
): SubjectLine {
  const label = labelOverride ?? `${familyName(config, familie)} ${niveau}`;
  const have = passedLevel(profile, familie, config);
  if (have && covers(have, niveau)) {
    return { label, familie, niveau, status: 'allerede_daekket', courses: [] };
  }
  const chain = resolveChain(data.subjects, familie, niveau, have ?? 'ingen');
  if (!chain) {
    return { label, familie, niveau, status: have === undefined ? 'ukendt' : 'mangler', courses: [], no_chain: true };
  }
  return {
    label,
    familie,
    niveau,
    status: have === undefined ? 'ukendt' : 'mangler',
    courses: chain.map((c) => courseInfo(data, c, profile, config, today)),
  };
}

/** Læs en pakkes fagtekster, fx "Dansk A (i stamklasse)", "Idræt C ELLER Psykologi C", "Matematik C og Matematik B". */
export function parsePackageSubjects(texts: string[], config: MatchingConfig): ReqItem[] {
  const byFamily = new Map<string, Level>();
  const anyOf: ReqItem[] = [];
  const nameToFamily = new Map<string, string>();
  for (const [fam, name] of Object.entries(config.subject_family_names)) {
    if (!fam.startsWith('_')) nameToFamily.set(slug(name), fam);
  }
  const parseOne = (t: string): { familie: string; niveau: Level } | null => {
    const m = /^\s*(.+?)\s+(A|B|C|D|G|FED)\s*$/.exec(t.replace(/\(.*?\)/g, '').trim());
    if (!m) return null;
    const fam = nameToFamily.get(slug(m[1]));
    if (!fam) return null;
    return { familie: fam, niveau: m[2] as Level };
  };
  for (const raw of texts) {
    const text = raw.replace(/\(.*?\)/g, '').trim();
    if (/\sELLER\s/.test(text)) {
      const alts = text.split(/\s+ELLER\s+/).map(parseOne).filter(Boolean) as { familie: string; niveau: Level }[];
      if (alts.length) anyOf.push({ any_of: alts });
      continue;
    }
    for (const part of text.split(/\s+og\s+/)) {
      const p = parseOne(part);
      if (!p) continue;
      const prev = byFamily.get(p.familie);
      if (!prev || levelRank(p.niveau) > levelRank(prev)) byFamily.set(p.familie, p.niveau);
    }
  }
  return [...[...byFamily.entries()].map(([familie, niveau]) => ({ familie, niveau })), ...anyOf];
}

function linesFromReqs(
  data: VucvData,
  config: MatchingConfig,
  profile: Profile,
  reqs: ReqItem[],
  today: Date,
): SubjectLine[] {
  return reqs.map((r) => {
    if ('any_of' in r) {
      // Vælg et alternativ der allerede er dækket, ellers det første
      const label = r.any_of.map((a) => `${familyName(config, a.familie)} ${a.niveau}`).join(` ${T.or} `);
      const covered = r.any_of.find((a) => covers(passedLevel(profile, a.familie, config), a.niveau));
      const pick = covered ?? r.any_of[0];
      const line = subjectLine(data, config, profile, pick.familie, pick.niveau, today, label);
      if (!covered) line.note = T.choose_one;
      return line;
    }
    return subjectLine(data, config, profile, r.familie, r.niveau, today);
  });
}

function goalPackageId(data: VucvData, profile: Profile, config: MatchingConfig, programId: string): string | null {
  if (programId === 'erhvervsakademi-pakker' && profile.goal === 'erhvervsakademi') {
    return profile.ea_package_id ?? null;
  }
  const goalName = profile.goal ? config.goal_id_to_goal_map[profile.goal] : undefined;
  const entry = goalName ? data.goal_map.find((g) => g.goal === goalName) : undefined;
  if (!entry) return null;
  for (const [pid, hint] of entry.routes) {
    if (pid !== programId || !hint) continue;
    const token = hint.split(/\s/)[0];
    const pkg = data.profession_packages.find((p) => p.id === token);
    if (pkg) return pkg.id;
  }
  return null;
}

/** Fag ønsket på G/FED/D-niveau hører til AVU-familien (fx dansk → dansk-avu). */
export function normalizeWanted(data: VucvData, wanted: { familie: string; niveau: Level }[]) {
  return wanted.map((w) => {
    if (levelRank(w.niveau) <= 2 && !w.familie.endsWith('-avu')) {
      const avuFam = `${w.familie}-avu`;
      if (data.subjects.some((s) => s.familie === avuFam)) return { familie: avuFam, niveau: w.niveau };
    }
    return w;
  });
}

/** Lav fagplan (lag 3) for et program. */
export function subjectPlanFor(
  programId: string,
  data: VucvData,
  config: MatchingConfig,
  profile: Profile,
  today: Date,
): SubjectPlan | undefined {
  const program = data.programs.find((p) => p.id === programId);
  if (!program) return undefined;
  const wanted = normalizeWanted(data, profile.wanted_subjects ?? []);

  if (programId === 'hf-professionsfagpakke' || programId === 'erhvervsakademi-pakker') {
    const pkgId = goalPackageId(data, profile, config, programId);
    const pkg = pkgId ? data.profession_packages.find((p) => p.id === pkgId) : undefined;
    if (!pkg) {
      return { title: T.plan_title_subjects, lines: [], notes: [T.no_package_data] };
    }
    const notes: string[] = [];
    if (pkg.start) notes.push(pkg.start);
    return {
      title: `${T.plan_title_package} ${pkg.title}`,
      lines: linesFromReqs(data, config, profile, parsePackageSubjects(pkg.subjects, config), today),
      notes,
      package_id: pkg.id,
      package_url: pkg.url,
      package_signup: pkg.signup_url,
    };
  }

  if (programId === 'forkursus-eux-faengsel') {
    const ids = (program.subjects as string[] | undefined) ?? [];
    const lines: SubjectLine[] = ids.map((idText) => {
      const alts = idText.split('/').map((x) => x.trim());
      const subs = alts.map((id) => data.subjects.find((s) => s.id === id)).filter(Boolean) as Subject[];
      if (!subs.length) {
        return { label: idText, familie: '', niveau: 'C', status: 'ukendt', courses: [], no_chain: true };
      }
      const first = subs[0];
      const label = subs.map((s) => s.titel).join(` ${T.or} `);
      const line = subjectLine(data, config, profile, first.familie, first.til_niveau as Level, today, label);
      if (subs.length > 1) line.note = T.choose_one;
      return line;
    });
    const plan: SubjectPlan = { title: T.plan_title_subjects, lines, notes: [] };
    if (profile.goal === 'faengselsbetjent') {
      const pkg = data.profession_packages.find((p) => p.id === 'faengselsbetjent');
      if (pkg) plan.notes.push(`${T.faengsel_pkg_note} ${pkg.subjects.join(', ')}.`);
    }
    return plan;
  }

  if (programId === 'fuld-hf-enkeltfag') {
    const lines = linesFromReqs(data, config, profile, config.full_hf_mandatory_parsed.items, today);
    const mandatoryFamilies = new Set<string>();
    for (const it of config.full_hf_mandatory_parsed.items) {
      if ('any_of' in it) it.any_of.forEach((a) => mandatoryFamilies.add(a.familie));
      else mandatoryFamilies.add(it.familie);
    }
    // Valgfag ud fra interesser
    const fams: string[] = [];
    for (const i of profile.interests ?? []) {
      for (const f of config.interest_to_subject_families[i] ?? []) if (!fams.includes(f)) fams.push(f);
    }
    const electives = fams
      .map((f) => {
        // Valgfag: obligatoriske fag kan kun bruges som valgfag ved løft (C-B), ikke på samme niveau
        const courses = data.subjects
          .filter((s) => s.familie === f && s.gruppe === 'HF-enkeltfag')
          .filter((s) => !mandatoryFamilies.has(f) || levelRank(s.fra_niveau) >= levelRank('C'))
          .map((s) => courseInfo(data, s, profile, config, today));
        return { familie: f, name: familyName(config, f), courses };
      })
      .filter((e) => e.courses.length > 0)
      .slice(0, 6);
    const plan: SubjectPlan = {
      title: T.plan_title_full_hf,
      lines,
      notes: [...data.full_hf_rules.special_exams.map((s: string) => s), data.full_hf_rules.elective_note],
      electives,
      elective_combinations: data.full_hf_rules.elective_combinations.map(
        (c: { id: number; rule: string }) => `${T.combination} ${c.id}: ${c.rule}`,
      ),
    };
    if (profile.goal === 'universitet') {
      const ba = data.subjects.filter((s) => s.fra_niveau === 'B' && s.til_niveau === 'A').map((s) => s.titel);
      const cb = data.subjects.filter((s) => s.fra_niveau === 'C' && s.til_niveau === 'B').map((s) => s.titel);
      plan.university_extra = `${data.full_hf_rules.university_pack} ${T.examples_cb} ${cb.slice(0, 6).join(', ')}. ${T.examples_ba} ${ba.join(', ')}.`;
    }
    return plan;
  }

  if (programId === 'hf-enkeltfag' || programId === 'avu' || programId === 'selvstuderende') {
    const isAvu = programId === 'avu';
    const groupOk = (fam: string) =>
      data.subjects.some((s) => s.familie === fam && (s.gruppe === 'HF-enkeltfag') !== isAvu);
    let picks = wanted.filter((w) => groupOk(w.familie));
    const notes: string[] = [];
    if (!picks.length && isAvu) {
      const fams = profile.is_dansk_andetsprog ? config.core_avu_families.andetsprog : config.core_avu_families.modersmaal;
      picks = fams.map((f) => ({ familie: f, niveau: 'FED' as Level }));
      notes.push(T.avu_core_note);
    }
    if (!picks.length && !isAvu) {
      // Forslag ud fra interesser (første kursus i familien)
      const fams: string[] = [];
      for (const i of profile.interests ?? []) {
        for (const f of config.interest_to_subject_families[i] ?? []) if (!fams.includes(f)) fams.push(f);
      }
      const suggestions = fams
        .map((f) => data.subjects.find((s) => s.familie === f && s.gruppe === 'HF-enkeltfag'))
        .filter(Boolean) as Subject[];
      if (!suggestions.length) {
        return { title: T.plan_title_subjects, lines: [], notes: [T.choose_subjects_with_adviser] };
      }
      return {
        title: T.plan_title_suggestions,
        lines: [],
        notes: [T.interest_suggestion_note],
        electives: suggestions.slice(0, 5).map((s) => ({
          familie: s.familie,
          name: familyName(config, s.familie),
          courses: [courseInfo(data, s, profile, config, today)],
        })),
      };
    }
    return {
      title: T.plan_title_subjects,
      lines: picks.map((w) => subjectLine(data, config, profile, w.familie, w.niveau, today)),
      notes,
    };
  }

  if (program.curriculum && Array.isArray(program.curriculum)) {
    return { title: T.plan_title_curriculum, lines: [], notes: [], curriculum: program.curriculum };
  }
  return undefined;
}
