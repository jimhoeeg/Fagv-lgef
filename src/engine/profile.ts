import type { Answers, MatchingConfig, Profile, SuGuess } from './types';

/** Afsnit 4: beregn afledte felter (profile → flags). */
export function buildProfile(answers: Answers, config: MatchingConfig): Profile {
  const education = answers.education ?? [];
  const support = answers.support ?? [];
  const passed = answers.subjects_passed ?? {};

  const has_gymnasial_exam = education.includes('gymnasial_eksamen');
  const has_higher_ed = education.includes('videregaaende');
  const has_eud = education.includes('eud');
  const is_dansk_andetsprog =
    answers.danish_background === 'andetsprog_dk2m6' || answers.danish_background === 'andetsprog_laverenivau';

  // Manglende dansk/matematik G/FED: kun hvis brugeren udtrykkeligt har svaret "ingen" for faget.
  const missingCore = ['dansk', 'matematik'].some((k) => passed[k] === 'ingen');
  const needs_9_10 = education.includes('mangler_9_10') || missingCore;

  const exception18_24 =
    answers.employed20 === true ||
    answers.self_supporting === true ||
    answers.on_maternity_leave === true ||
    answers.in_youth_education === true ||
    ((has_eud || education.includes('afbrudt_gymnasial')) && needs_9_10);

  const avu_age_ok = answers.age_band === '25_plus' || (answers.age_band === '18_24' && exception18_24);

  const ordblind_flag = support.includes('ordblind') || support.includes('ordblind_tror');
  const psykisk_saarbar = support.includes('psykisk_saarbar');

  const su_hours_guess = answers.hours_per_week
    ? (config.su_hours_guess[answers.hours_per_week] as SuGuess)
    : undefined;

  let ea_has_own_page: boolean | undefined;
  let ea_package_id: string | null | undefined;
  if (answers.ea_education) {
    const hit = config.ea_educations.list.find(([name]) => name === answers.ea_education);
    ea_package_id = hit ? hit[1] : null;
    ea_has_own_page = !!ea_package_id;
  }

  return {
    ...answers,
    education,
    support,
    subjects_passed: passed,
    interests: answers.interests ?? [],
    has_gymnasial_exam,
    has_higher_ed,
    has_eud,
    needs_9_10,
    is_dansk_andetsprog,
    avu_age_ok,
    ordblind_flag,
    psykisk_saarbar,
    su_hours_guess,
    ea_has_own_page,
    ea_package_id,
  };
}

/** Højeste beståede niveau for en fagfamilie (fra "Fag du allerede har bestået"). */
export function passedLevel(profile: Profile, familie: string, config: MatchingConfig): string | undefined {
  const key = config.passed_key_for_family[familie] ?? familie;
  return profile.subjects_passed?.[key];
}
