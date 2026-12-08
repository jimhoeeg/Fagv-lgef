import type { Answers } from '../../src/engine';

/** Fiktive personas fra prompten, afsnit 12. */
export const personas: Record<string, Answers> = {
  mette: {
    goal: 'sygeplejerske', education: ['afsluttet_10'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '25_plus', hours_per_week: '20_30', work: 'deltid', tempo: 'hurtigt', form_pref: 'online', self_study: 3,
    computer_ok: 'ja', location: 'kun_online', su_important: 'ved_ikke', start_wish: 'hurtigst', interests: ['sundhed_og_krop'],
  },
  amir: {
    goal: 'faa_9_10_klasse', education: ['udenlandsk', 'mangler_9_10'], danish_background: 'andetsprog_dk2m6',
    age_band: '25_plus', residence_permit: 'ja', form_pref: 'hold_dag', location: 'roedovre', hours_per_week: '30_plus',
    tempo: 'ved_ikke', start_wish: 'jan_2027',
  },
  sofie: {
    goal: 'hf_eksamen', education: ['afsluttet_9'], danish_background: 'modersmaal', left_school_over_1yr: 'under_1_aar',
    age_band: 'under18', support: ['ingen'],
  },
  lars: {
    goal: 'sygeplejerske', education: ['afsluttet_10', 'videregaaende'], danish_background: 'modersmaal',
    left_school_over_1yr: 'over_1_aar', age_band: '25_plus', wanted_subjects: [{ familie: 'matematik', niveau: 'B' }],
    hours_per_week: '10_20', work: 'fuldtid', tempo: 'eget_tempo', form_pref: 'online', self_study: 3, computer_ok: 'ja',
    su_important: 'ja', location: 'kun_online',
  },
  nadia: {
    goal: 'hf_eksamen', education: ['afsluttet_10'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '18_24', support: ['ordblind'], form_pref: 'hold_dag', location: 'albertslund', start_wish: 'aug_2027',
    hours_per_week: '30_plus', su_important: 'ja',
  },
  peter: {
    goal: 'forbedre_basis', education: ['mangler_9_10'], danish_background: 'modersmaal', age_band: '25_plus',
    hours_per_week: 'lt10', work: 'fuldtid', form_pref: 'hold_dag', location: 'albertslund',
  },
  jonas: {
    goal: 'erhvervsakademi', ea_education: 'Automationsteknolog', education: ['afsluttet_10', 'eud'],
    danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar', age_band: '25_plus', form_pref: 'blanding',
    location: 'begge', tempo: 'hurtigt',
  },
  emma: {
    goal: 'paedagog', education: ['afsluttet_10', 'gymnasial_eksamen'], danish_background: 'modersmaal',
    left_school_over_1yr: 'over_1_aar', age_band: '25_plus', su_important: 'ja', hours_per_week: '30_plus',
  },
  mikkel: {
    goal: 'et_fag', education: ['mangler_9_10'], danish_background: 'modersmaal', age_band: '18_24', employed20: true,
    wanted_subjects: [{ familie: 'dansk', niveau: 'FED' }, { familie: 'matematik', niveau: 'FED' }],
    hours_per_week: '10_20', work: 'deltid', form_pref: 'hold_dag', location: 'roedovre',
  },
  sara: {
    goal: 'faa_9_10_klasse', education: ['mangler_9_10'], danish_background: 'modersmaal', age_band: '18_24',
    employed20: false, self_supporting: false, on_maternity_leave: false, in_youth_education: false, work: 'ledig',
  },
  oliver: {
    goal: 'hf_eksamen', education: ['afsluttet_10'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '18_24', support: ['psykisk_saarbar'], form_pref: 'hold_dag', start_wish: 'aug_2027', location: 'begge',
  },
  henrik: {
    goal: 'universitet', education: ['afsluttet_9'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '25_plus', tempo: 'eget_tempo', form_pref: 'blanding', interests: ['natur_og_teknologi', 'filosofi_og_religion'],
  },
  fatima: {
    goal: 'faengselsbetjent', education: ['afsluttet_10'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '25_plus', form_pref: 'hold_dag', location: 'albertslund', tempo: 'hurtigt', start_wish: 'aug_2027',
  },
  julie: {
    goal: 'et_fag', education: ['afsluttet_10'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '25_plus', child_under7_at_home: 'ja', hours_per_week: '10_20', form_pref: 'online', self_study: 3,
    computer_ok: 'ja', su_important: 'ja', tempo: 'eget_tempo', location: 'kun_online',
  },
  bent: {
    goal: 'et_fag', education: ['afsluttet_9'], danish_background: 'modersmaal', left_school_over_1yr: 'over_1_aar',
    age_band: '25_plus', pensioner_60plus: true, work: 'andet', wanted_subjects: [{ familie: 'italiensk', niveau: 'B' }],
    interests: ['sprog_og_kultur'], form_pref: 'online', self_study: 3, computer_ok: 'ja', tempo: 'eget_tempo',
  },
  vedIkke: {
    goal: 'ved_ikke', tempo: 'ved_ikke', su_important: 'ved_ikke', start_wish: 'ved_ikke', form_pref: 'ved_ikke',
    support: ['vil_ikke_sige'],
  },
  under18Ordblind: {
    goal: 'hf_eksamen', education: ['afsluttet_9'], danish_background: 'modersmaal', age_band: 'under18',
    left_school_over_1yr: 'under_1_aar', support: ['ordblind'],
  },
  dsaNoPermit: {
    goal: 'faa_9_10_klasse', education: ['udenlandsk', 'mangler_9_10'], danish_background: 'andetsprog_dk2m6',
    age_band: '25_plus', residence_permit: 'nej',
  },
};
