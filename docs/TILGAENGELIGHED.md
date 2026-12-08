# Tilgængelighed (WCAG 2.1 AA)

## Automatiske tests

| Test | Fil |
|---|---|
| axe-core (wcag2a/aa, wcag21a/aa): 0 serious/critical på alle 7 trin, fejltilstand, resultatskærm (med alle detaljer åbne) og vejledertilstand – på 320 px og 1280 px | `tests/a11y/wizard.spec.ts` |
| Ingen vandret scroll ved 320 px | `tests/a11y/wizard.spec.ts` |
| Hele forløbet kun med tastatur (Tab, mellemrum, Enter) + «Ret svar» | `tests/a11y/wizard.spec.ts` |
| Fokus flyttes til trinnets overskrift ved trinskift og til resultatets overskrift | `tests/a11y/wizard.spec.ts` |
| Kontrast for alle farvekombinationer (tekst ≥ 4,5:1, fokusring/kanter ≥ 3:1, koral aldrig som tekst) | `tests/unit/contrast.test.ts` |
| Værtssidens CSS påvirker ikke widgetten (Shadow DOM) | `tests/a11y/wizard.spec.ts` |

Kør: `npm run test:a11y`

## Sådan er det bygget

- Semantisk HTML. Radio- og afkrydsningsgrupper ligger i `fieldset` med `legend`, og alle felter har synlige `label`.
- Fejl (fx intet mål valgt) vises som tekst med ⚠, kobles med `aria-describedby` og `aria-invalid`, og fokus flyttes til feltet.
- Ved trinskift flyttes fokus til trinnets overskrift (`h2` med `tabindex="-1"`). Fremdriften («Trin 3 af 7») meddeles via `aria-live="polite"`.
- Fokusringen er 3 px i #4663ac (5,8:1 mod hvid, ≥ 3:1 mod lime).
- Alle knapper og valgmuligheder er mindst 44×44 px.
- Information gives aldrig kun med farve: ✔/⚠ suppleres af tekst for skærmlæsere og tekstlabels som «Passer godt» og «Tal med en vejleder om dette».
- `prefers-reduced-motion` respekteres (der er ingen animationer).
- `lang="da"` er sat på widgetten. Overskrifterne går fra `h2` (trin/resultat) til `h3` (kort) og `h4` (afsnit).
- Layoutet er mobil først fra 320 px og bruger container queries, så det tilpasser sig pladsen på værtssiden. Tekst kan forstørres til 200 %.
- Udfoldelige afsnit bruger `<details>/<summary>`, som kan betjenes med tastatur.
- Links, der åbner i et nyt vindue, siger det til skærmlæsere.
- Kontrasttema: `data-theme="kontrast"`.

## Kontrast (beregnet)

| Kombination | Kontrast |
|---|---|
| #143f4d på hvid (tekst, knapper) | 11,4:1 |
| Hvid på #143f4d (primær knap) | 11,4:1 |
| #4663ac på hvid (links, fokus) | 5,8:1 |
| #143f4d på #e7ea73 (valgt mulighed, badge) | 8,9:1 |
| #143f4d på #edeeec | 9,8:1 |
| #7a3b00 på hvid (⚠-tekst) | 8,4:1 |
| #6b7280 på hvid (formularkanter) | 4,8:1 |
| #ef6479 på hvid | 3,1:1 – **kun dekoration** (kort-top, intro-streg) |

## Manuel tjekliste (før lancering)

- [ ] NVDA + Firefox og VoiceOver + Safari (macOS og iOS): Gennemfør hele forløbet og læs resultatet.
- [ ] TalkBack + Chrome (Android).
- [ ] Zoom til 200 % og 400 % (320 px-bredde): Intet forsvinder, og der er ingen vandret scroll.
- [ ] Windows' høj-kontrast-tilstand: Fokusring og knapper er synlige.
- [ ] Kun tastatur i den rigtige WordPress-side: Rækkefølgen giver mening, og ingen elementer fanger fokus.
- [ ] Udskriv eller gem som PDF: Resultatet er læsbart.
- [ ] Sprog: Læs teksterne med 2–3 brugere (fx en ordblind og en med dansk som andetsprog). Er sproget klart nok (B1)?
- [ ] Tjek fonte på skolens server (`fonts/` ligger ved siden af scriptet).
