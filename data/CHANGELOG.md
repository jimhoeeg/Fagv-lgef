# Ændringslog for data

Skriv nyeste ændring øverst: dato, hvem, hvad og hvorfor.

## 2026-12-08 – design version 2

- `matching-config.json`: `interest_to_goals` er tilføjet. Den bruges kun til «Måske noget for dig?» og påvirker ikke scoren. Se `docs/ANTAGELSER.md` §6b.

## 2026-12-08 – første version

- `vestegnen.json`: Data hentet fra https://vucv.dk/ den 8. december 2026 (datablokken i prompten, afsnit 17). Indholdet er uændret, men filen er formateret med indrykning.
- `kilder/vestegnen_data_fuld.json`: Den fulde kildefil med længere tekster (uændret, bruges ikke af widgetten).
- `matching-rules.json`: Reglerne fra prompten (afsnit 17b).
  - 15 regler er tilføjet (`"added": true`): ukendt alder og basisoplysninger, ukendt opholdstilladelse, fængselsbetjentens ekstra krav, EA-pakke uden egen side, straf for fuld HF med gymnasial eksamen, straf for selvstuderende, SU-info for afbrudt gymnasial, ug.dk-info for fuld HF og EUX-info for AVU.
  - `COND-EA-EUDUNKNOWN` er ændret: gælder ikke ved målet fængselsbetjent.
  - `INFO-EXTERNAL-REQ` er ændret: teknisk henvisning fjernet fra teksten.
- `matching-config.json`: Konfigurationen fra prompten (afsnit 17c) med tilføjede koblinger (mål → goal_map, programegenskaber, fagnavne m.m.). Se `docs/ANTAGELSER.md`.
- `schema.json`: Første version.
