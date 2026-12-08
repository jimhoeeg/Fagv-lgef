/* Typer for data, svar, profil og resultater. */

export type Level = 'ingen' | 'G' | 'FED' | 'D' | 'C' | 'B' | 'A';

export type GoalId =
  | 'paedagog'
  | 'sygeplejerske'
  | 'socialraadgiver'
  | 'bioanalytiker'
  | 'radiograf'
  | 'ergoterapeut'
  | 'laerer'
  | 'faengselsbetjent'
  | 'politi'
  | 'erhvervsakademi'
  | 'universitet'
  | 'eux_erhvervsuddannelse'
  | 'hf_eksamen'
  | 'forbedre_basis'
  | 'faa_9_10_klasse'
  | 'et_fag'
  | 'ved_ikke';

export interface WantedSubject {
  familie: string;
  niveau: Level;
}

/** Brugerens svar fra spørgeflowet. Alt er valgfrit (ukendt = undefined). */
export interface Answers {
  goal?: GoalId;
  ea_education?: string;
  wanted_subjects?: WantedSubject[];
  education?: string[];
  danish_background?: 'modersmaal' | 'andetsprog_dk2m6' | 'andetsprog_laverenivau';
  subjects_passed?: Record<string, Level>;
  left_school_over_1yr?: 'under_1_aar' | 'over_1_aar';
  age_band?: 'under18' | '18_24' | '25_plus';
  employed20?: boolean;
  self_supporting?: boolean;
  on_maternity_leave?: boolean;
  in_youth_education?: boolean;
  residence_permit?: 'ja' | 'nej' | 'vil_ikke_sige';
  hours_per_week?: 'lt10' | '10_20' | '20_30' | '30_plus';
  work?: 'fuldtid' | 'deltid' | 'ledig' | 'studerende' | 'andet';
  child_under7_at_home?: 'ja' | 'nej' | 'vil_ikke_sige';
  tempo?: 'hurtigt' | 'eget_tempo' | 'ved_ikke';
  su_important?: 'ja' | 'nej' | 'ved_ikke';
  start_wish?: 'hurtigst' | 'jan_2027' | 'aug_2027' | 'ved_ikke';
  pensioner_60plus?: boolean;
  form_pref?: 'online' | 'hold_dag' | 'blanding' | 'ved_ikke';
  self_study?: 1 | 2 | 3;
  computer_ok?: 'ja' | 'nej' | 'lidt';
  location?: 'albertslund' | 'roedovre' | 'begge' | 'kun_online';
  interests?: string[];
  support?: string[];
  freetext?: string;
}

export type SuGuess = 'sandsynligvis_ikke' | 'maaske' | 'ja';

export interface Profile extends Answers {
  has_gymnasial_exam: boolean;
  has_higher_ed: boolean;
  has_eud: boolean;
  needs_9_10: boolean;
  is_dansk_andetsprog: boolean;
  avu_age_ok: boolean;
  ordblind_flag: boolean;
  psykisk_saarbar: boolean;
  su_hours_guess?: SuGuess;
  ea_has_own_page?: boolean;
  ea_package_id?: string | null;
}

/* ---------- Regler ---------- */

export type Op = 'eq' | 'in' | 'has' | 'isTrue' | 'isFalse' | 'unknown' | 'gte';

export type Condition =
  | { all: Condition[] }
  | { any: Condition[] }
  | { not: Condition }
  | { field: string; op: Op; value?: unknown };

export type Effect = 'block' | 'condition' | 'info' | 'penalty' | 'boost';

export interface Rule {
  id: string;
  program: string;
  effect: Effect;
  when: Condition;
  msg_da: string;
  source: string;
  points?: number;
  added?: boolean;
}

export type Status = 'eligible' | 'conditional' | 'blocked' | 'not_offered';

export interface FiredRule {
  id: string;
  effect: Effect;
  msg: string;
  source: string;
  points?: number;
}

/* ---------- Data (kun de felter motoren bruger) ---------- */

export interface Program {
  id: string;
  name: string;
  category?: string;
  offered: boolean | null;
  status?: string;
  summary?: string;
  forms?: string[];
  locations?: string[];
  duration?: string;
  start?: Record<string, string> | string;
  price?: Record<string, unknown>;
  su?: { eligible: boolean; conditions?: string };
  url?: string;
  urls?: Record<string, string>;
  signup_url?: string;
  curriculum?: string[];
  subjects?: string[];
  admission?: Record<string, unknown>;
  verified?: boolean;
  last_verified?: string;
  [k: string]: unknown;
}

export interface Subject {
  id: string;
  titel: string;
  familie: string;
  gruppe: string;
  fra_niveau: string;
  til_niveau: string;
  former: string[];
  hold_sted?: string[];
  hold_start?: string;
  kun?: string[];
  kursusdage?: boolean;
  bruges_til?: string;
  adgang: string;
  timer_vejledende?: number[];
  eksamen?: string;
  note?: string;
  url: string;
  tilmeld: string;
  verified?: boolean;
  last_verified?: string;
}

export interface ProfessionPackage {
  id: string;
  title: string;
  kind: string;
  url: string;
  signup_url: string;
  target_education: string;
  subjects: string[];
  forms: string[];
  locations: string[];
  weekly_hours: number | null;
  fee_dkk: number | null;
  start?: string;
  admission?: string;
}

export interface GoalMapEntry {
  goal: string;
  routes: [string, string | null][];
  ext?: string;
}

export interface VucvData {
  meta: { retrieved: string; disclaimers?: string[]; [k: string]: unknown };
  institution: any;
  programs: Program[];
  subjects: Subject[];
  profession_packages: ProfessionPackage[];
  two_year_hf_packages: any[];
  full_hf_rules: any;
  economy: any;
  calendar_2026_27: any;
  application_deadlines: { what: string; source: string }[];
  kursusdage_e_learning: string[][];
  kursusdage_kolonner?: string[];
  goal_map: GoalMapEntry[];
  external_requirements: any;
  gaps_and_unverified: string[];
  adgang_koder?: Record<string, string>;
}

export interface ProgramAttributes {
  elearning: boolean;
  hold: boolean;
  locations: string[];
  tempo: 'flex' | '1aar' | 'halvaar' | '3aar';
  start: string[];
  load: 'hoej' | 'lav' | 'flex';
  price_order: number | null;
}

export interface MatchingConfig {
  weights: Record<string, number>;
  labels: { passer_rigtig_godt: number; passer_godt: number; maaske: number };
  max_main_results: number;
  goal_fit_points: {
    primary: number;
    secondary: number;
    unknown_goal_generic: { programs: string[]; points: number };
  };
  program_roles: {
    candidates: string[];
    supplements_always_shown_as_info: string[];
    supplements_when_relevant: string[];
    not_offered: string[];
    never_recommend: string[];
    notes?: Record<string, string>;
  };
  interest_to_subject_families: Record<string, string[]>;
  interest_to_programs: Record<string, string[]>;
  interest_to_goals?: Record<string, string[] | string>;
  su_hours_guess: Record<string, string | number>;
  staleness_warning_days: number;
  ai: { enabled: boolean; endpoint: string; timeout_ms: number; max_freetext_chars: number };
  level_order: string[];
  goal_id_to_goal_map: Record<string, string>;
  extra_goal_routes: Record<string, any>;
  profile_goal_routes: Record<string, any>;
  ea_educations: { list: [string, string | null][] };
  program_attributes: Record<string, ProgramAttributes | string>;
  full_hf_mandatory_parsed: { items: ReqItem[] };
  subject_family_names: Record<string, string>;
  passed_key_for_family: Record<string, string>;
  passed_subject_keys: string[];
  core_avu_families: { modersmaal: string[]; andetsprog: string[] };
  advisor_query_param: string;
}

export type ReqItem = { familie: string; niveau: Level } | { any_of: { familie: string; niveau: Level }[] };

/* ---------- Resultater ---------- */

export interface Reason {
  id: string;
  ok: boolean; // ✔ eller ⚠
  text: string;
}

export interface CourseInfo {
  id: string;
  titel: string;
  niveau: string;
  former: string[];
  hold_sted?: string[];
  hold_start?: string;
  kun?: string[];
  timer?: number[];
  url: string;
  tilmeld: string;
  kursusdage?: string[][];
  su_note?: string;
  verified: boolean;
}

export type SubjectStatus = 'allerede_daekket' | 'mangler' | 'ukendt';

export interface SubjectLine {
  label: string; // fx "Dansk A"
  familie: string;
  niveau: Level;
  status: SubjectStatus;
  courses: CourseInfo[];
  no_chain?: boolean;
  note?: string;
}

export interface SubjectPlan {
  title: string;
  lines: SubjectLine[];
  notes: string[];
  electives?: { familie: string; name: string; courses: CourseInfo[] }[];
  elective_combinations?: string[];
  university_extra?: string;
  curriculum?: string[];
  package_id?: string;
  package_url?: string;
  package_signup?: string;
}

export interface SuAssessment {
  status: 'ja' | 'maaske' | 'sandsynligvis_ikke' | 'nej' | 'ukendt';
  text: string;
}

export interface ScoreBreakdown {
  [criterion: string]: number;
}

export interface ProgramResult {
  id: string;
  name: string;
  status: Status;
  score: number;
  label: 'passer_rigtig_godt' | 'passer_godt' | 'maaske' | 'lav';
  breakdown: ScoreBreakdown;
  goal_fit: number;
  rules: FiredRule[];
  reasons: Reason[];
  caveats: FiredRule[];
  infos: FiredRule[];
  blocks: FiredRule[];
  how: { label: string; value: string }[];
  price: string[];
  su: SuAssessment;
  subjectPlan?: SubjectPlan;
  external?: ExternalInfo;
  links: { label: string; url: string }[];
  cta: { kind: 'book' | 'tilmeld'; label: string; url: string };
  contacts: { label: string; value: string }[];
  summary?: string;
  verified: boolean;
}

export interface ExternalInfo {
  name: string;
  text: string;
  verified: boolean;
  sources: string[];
}

export interface Recommendation {
  main: ProgramResult[];
  alternatives: ProgramResult[];
  whyNot: ProgramResult[];
  supplements: ProgramResult[];
  all: ProgramResult[];
  noMatch: boolean;
  profile: Profile;
  stale: boolean;
  ageDays: number;
  retrieved: string;
}
