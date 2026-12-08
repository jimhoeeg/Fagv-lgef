# Antagelser, afvigelser og åbne spørgsmål

Dette dokument samler de antagelser, jeg har gjort under bygningen. Det dækker også afvigelser mellem prompten (afsnit 12) og data samt spørgsmål, som skolen skal tage stilling til. Prompten gemmes uændret i `docs/PROMPT.md`.

## 1. Data

| Emne | Antagelse |
|---|---|
| Datafil | `data/vestegnen.json` er datablokken fra prompten (afsnit 17) med danske feltnavne. Indholdet er uændret, men filen er formateret med indrykning. Den fulde kildefil med engelske feltnavne og længere tekster ligger uændret i `data/kilder/vestegnen_data_fuld.json`. Den bruges ikke af widgetten. |
| Regler | `data/matching-rules.json` er afsnit 17b. **15 regler er tilføjet** (mærket `"added": true`), og **2 er ændret** (mærket `"changed"`). Se afsnit 3. |
| Konfiguration | `data/matching-config.json` er afsnit 17c. Felterne `goal_id_to_goal_map`, `extra_goal_routes`, `profile_goal_routes`, `ea_educations`, `program_attributes`, `full_hf_mandatory_parsed`, `subject_family_names`, `passed_key_for_family`, `passed_subject_keys` og `core_avu_families` er tilføjet. |
| Programmernes egenskaber | Former, steder, tempo, start og belastning pr. program (`program_attributes`) er skrevet ind manuelt ud fra `programs[]`. Fritekstfelterne kan ikke læses sikkert maskinelt. **Skal tjekkes af skolen.** |
| Priser | Priser vises som skolens egne tekster. Står beløbet ikke på siden (pædagog-, sygeplejerske- og socialrådgiverpakken samt forkurset), vises «Det ved vi ikke endnu – spørg en studievejleder» efterfulgt af skolens tekst. |
| Steder for pakker | Professionsfagpakkerne regnes som udbudt i Albertslund (samlesiden). Pakkesiderne nævner også Rødovre. Det er uklart. |
| `verified` / `last_verified` | Felterne er understøttet i schemaet, men ingen data er markeret som verificeret endnu. Derfor viser vejlederlaget «Mangler verificering» på alt. |

## 2. Spørgeflow

- **Kun målet (trin 1) er obligatorisk**, og man kan vælge «Ved ikke». Alle andre trin kan springes over, så «ved ikke»-profilen altid giver et resultat.
- **Nyt valgfrit felt «Ved du allerede, hvilke fag du vil tage?»** (`wanted_subjects`, op til 4 fag med niveau). Det er nødvendigt for persona 4 (Lars: Matematik B), 9 (Mikkel: Dansk/Matematik FED) og 15 (Bent: Italiensk). Prompten har ikke et spørgsmål, hvor man kan vælge et konkret fag. Ønsker man niveau G eller FED, bruges AVU-faget. Ønsker man C, B eller A, bruges HF-faget.
- **Underspørgsmål til erhvervsakademi**: Rullelisten indeholder de 23 uddannelser, som er nævnt på samlesiden. Kun 4 af dem har en pakke med egen side (`ea_educations.list`).
- **Hjælpespørgsmålene om e-learning** (selvstændighed og computer) vises kun, når man vælger «online» eller «blanding». Det følger princippet «spørg aldrig mere end nødvendigt».
- **Opholdstilladelse** spørges kun, hvis man har dansk som andetsprog. Svarer man «vil ikke sige», eller springer man over, giver det et forbehold. Det er ikke en blokering.
- **Følsomme svar** (støtte og opholdstilladelse) vises ikke i opsummeringen og kommer heller ikke med, når resultatet kopieres som tekst.
- **Trin 8 (fritekst)** findes kun, når AI er slået til. Det kan altid springes over.

## 3. Regler – tilføjet og ændret

| Regel | Hvorfor |
|---|---|
| `COND-UNKNOWN-BASICS` (`program: "*"`) | Ukendt alder **og** uddannelse giver et forbehold på alle forslag (afsnit 5, punkt 11). |
| `COND-UNKNOWN-AGE-avu/fvu/basispakken` | Aldersreglen kan ikke vurderes uden alder. |
| `COND-RESIDENCE-UNKNOWN-avu/fvu/basispakken` | Dansk som andetsprog uden svar om opholdstilladelse giver et forbehold. |
| `INFO-FAENGSEL-EXTRA-*` | Persona 13: «Fængselsbetjentuddannelsen har yderligere adgangskrav». Teksten står i `programs[forkursus-eux-faengsel].admission.extra`. |
| `COND-EA-NOPAGE` | Persona 7: Pakken (fx Automationsteknolog) har ingen egen side. Brugeren henvises til en vejleder. |
| `PEN-GYM-fuld-hf-enkeltfag` | Persona 8: Med en gymnasial eksamen giver det ikke mening at foreslå en hel HF. |
| `PEN-SELVSTUD` | `program_roles.notes`: «Anbefales kun hvis bruger selv ønsker eksamen uden undervisning». |
| `INFO-NOSU-GYM-hf-professionsfagpakke` | Pakken giver kun SU til fag, man ikke har haft før (`programs[].su.conditions`). |
| `INFO-EXTERNAL-REQ-fuld-hf-enkeltfag` | «Tjek ug.dk» ved universitet, lærer og politi. |
| `INFO-EUX-AVU` | Data: «Alle erhvervsuddannelser kræver dansk og matematik på 9. klasses niveau». |
| **Ændret** `COND-EA-EUDUNKNOWN` | Gælder ikke længere, når målet er fængselsbetjent. Fængselsbetjent-pakken kræver ikke en erhvervsuddannelse (se `profession_packages[faengselsbetjent].admission`). |
| **Ændret** `INFO-EXTERNAL-REQ` | Den tekniske sætning «Se external_requirements i data.» er fjernet fra brugerteksten. Kravene vises i stedet i et eget felt. |

## 4. Matchning

- **Mål → forløb**: Prompten bruger id'er som `paedagog`, mens `goal_map` bruger navne som «Pædagog». Koblingen står i `goal_id_to_goal_map`. `hf_eksamen` og `et_fag` findes ikke i `goal_map`, så de har egne ruter i `extra_goal_routes`. `ved_ikke` kobles til «Kom i gang efter pause / usikker» og får desuden de generiske 20 point.
- **Første rute** i en `goal_map`-indgang er primær (35 point). Resten er sekundære (18 point).
- **Profilbaserede ruter**: Er man ordblind, psykisk sårbar eller har dansk som andetsprog (og mangler 9./10. klasse), bruges også goal_map-indgangene «Ordblind», «Psykisk sårbar» og «Dansk som andetsprog». De er primære, hvis målet er generelt (fx HF-eksamen eller «ved ikke»), og ellers sekundære.
- **Hovedforslag** er kun forløb med `goal_fit > 0` eller en boost og mindst «Passer måske» (30 point). Ellers ville urelaterede forløb fylde de 3 pladser ud. Resten kan komme med under «Alternativer».
- **«Hvorfor ikke …?»** viser kun blokerede eller ikke-udbudte forløb, der hører til brugerens mål eller profil. Ellers ville fx Basis-pakken stå der for alle med dansk som modersmål.
- **SU** er altid «vejledende»: Under 18 → nej. Gymnasial eksamen + HF-fag → nej. 18–24-undtagelse via job/selvforsørgelse → nej. FVU → nej (data). Fuldtidsforløb (hold) → sandsynligvis. Ellers bruges timer pr. uge, med en grænse på 23 SU-timer (17 med barn under 7 år).
- **`needs_9_10`** er sand, hvis man har valgt «mangler 9./10. klasse», eller hvis man udtrykkeligt har svaret «Ingen» for dansk eller matematik.
- **Fagkæder**: Hvis man ikke har udfyldt beståede fag, regnes kæden fra start, og status vises som «vi ved ikke, om du har det».
- **Valgfag til fuld HF** foreslås ud fra interesser. Obligatoriske fag foreslås kun som løft (C-B), ikke på samme niveau. Selve valgfagskombinationen vælges sammen med en vejleder. Alle 5 kombinationer vises.

## 5. Persona-kørsel (afsnit 12) – resultat og afvigelser

Alle 21 testcases er implementeret som automatiske tests og består (`npm test` og `npm run test:a11y`).

| # | Persona | Resultat | Afvigelse |
|---|---|---|---|
| 1 | Mette | Top: professionsfagpakke Sygeplejerske. Fag Dansk A, Engelsk B, Samfundsfag C, Biologi B. Forbehold om 9 måneders erhvervserfaring (ug.dk). Fuld HF som nr. 2. | **Biologi**: Prompten siger «Biologi C→B». Mette har ikke Biologi C, og pakken indeholder både Biologi C og B, så kæden er Biologi 0-C + C-B. |
| 2 | Amir | Top: Basis-pakken (fremmøde; Rødovre/Albertslund/Brøndby Strand/Taastrup), derefter AVU og FVU. | Prompten nævner ikke Amirs mål. Testen bruger «Jeg mangler 9./10. klasse». |
| 3 | Sofie | 2-årig HF `not_offered` under «Hvorfor ikke». AVU `conditional` (under 18). HF-enkeltfag `conditional` (under 1 år). | – |
| 4 | Lars | Top: HF-enkeltfag Matematik 0-C + C-B. Fuld pris-advarsel. SU «sandsynligvis ikke». | SU-vurderingen bygger på timer pr. uge. Data har ingen regel om, at en videregående uddannelse udelukker SU. |
| 5 | Nadia | Top: HF for ordblinde (Albertslund, august 2027, optagelse.dk 1. marts kl. 12). OBU som nr. 3. | – |
| 6 | Peter | Top: FVU (gratis, screening, ingen SU). | – |
| 7 | Jonas | Top: erhvervsakademi-pakker med forbeholdet «ingen egen side – kontakt vejleder». HF-enkeltfag nævnes. | – |
| 8 | Emma | Fagpakke `blocked` med teksten «… du kan bruge din eksamen til at søge direkte. Tjek adgangskrav på ug.dk». Ingen SU til HF-enkeltfag. | **Ingen hovedforslag**. Emma får skærmen «Vi kan ikke finde et sikkert match» med «Hvorfor ikke» åben og HF-enkeltfag som alternativ. Det er bevidst: Hun skal søge direkte. |
| 9 | Mikkel | AVU `eligible` via undtagelsen (job ≥ 20 t). Info «ingen SU». Dansk G+FED og Matematik G+FED. | – |
| 10 | Sara | AVU `conditional` (aldersregel). Knappen fører til at booke en vejleder. | – |
| 11 | Oliver | Top: HFx (august 2027). HF-enkeltfag som alternativ. SPS under «Det kan også være relevant». | – |
| 12 | Henrik | Top: fuld HF. 10 obligatoriske fag, udvidet fagpakke (C→B og B→A), 5 kombinationer, SSO + EP. SOF `not_offered`. | – |
| 13 | Fatima | Forkursus og EA-pakke Fængselsbetjent. Begge har forbeholdet om blivfaengselsbetjent.dk. | Kræver den ændrede regel `COND-EA-EUDUNKNOWN` (se afsnit 3). |
| 14 | Julie | Top: HF-enkeltfag. SU «sandsynligvis ikke», 17 SU-timer. | – |
| 15 | Bent | Top: HF-enkeltfag Italiensk 0-B (kun e-learning). Ekstra gebyr på 750 kr. | **SU**: Data siger ikke, at pensionister ikke kan få SU. Widgetten viser derfor «ved ikke» og ikke «nej». |
| 16 | «Ved ikke» | HF-enkeltfag, fuld HF og AVU (alle `conditional`). IKV som supplement. Knappen fører til at booke en vejleder. | FVU vises ikke som hovedforslag. Det står i de generelle muligheder, hvis der ikke er noget match. |
| 17 | Edge-cases | Under 18 + ordblind → HF for ordblinde. Dansk som andetsprog uden opholdstilladelse → forbehold. | – |
| 18 | Regel-enhedstests | Alle 79 regler har en positiv og en negativ test (regler med `{"all": []}` gælder altid). Fagkæder: Dansk A, Matematik B, Biologi B fra C, Engelsk B, Samfundsfag B og Tysk A fra B. | – |
| 19 | A11y | axe: 0 serious/critical på alle trin og resultatet ved 320 px og 1280 px. Hele forløbet kan gennemføres med tastatur. Kontrasttest. | Den manuelle gennemgang med skærmlæser mangler (se TILGAENGELIGHED.md). |
| 20 | Dataintegritet | `npm run validate` består. URL'er er gyldige. Ingen dubletter. Alle `goal_map`-programmer findes. | – |
| 21 | Privatliv | Kun script, data og fonte hentes. Intet gemmes. Med AI slået til sendes kun det anonyme objekt. | – |

## 6. Teknik

- **Ét script**: Bundlen er IIFE, så den virker med `<script defer>` uden `type="module"`. CSS er indlejret.
- **Reservekopi af data**: Data er bygget ind i scriptet (ca. 29 KB gzip), så widgetten virker, selvom `data-src` ikke kan hentes. Selve koden er ca. 28 KB gzip og dermed under grænsen på 60 KB.
- **AI**: Er fuldstændig fraværende i den normale bundle (det tjekkes ved build). `npm run build:ai` laver en separat `vucv-matchmaker.ai.js`.
- **AI og helbred**: Er det øverste forslag HFx, HF for ordblinde, OBU, SPS eller tilbud til døve, bruges AI **ikke**. Selve forslaget afslører nemlig helbredsoplysninger. Disse forløb fjernes også fra listen over forløb, der sendes til AI.
- **Fonte**: Inter (latin, vægt 400/500/600/700) er selvhostet fra npm-pakken `@fontsource/inter` og kopieres til `dist/fonts/`.
- **Iframe**: `embed.html` sender kun `{type, height}` til forældresiden.
- **Vejledertilstand**: `?advisor=1` eller `data-advisor="1"`.

## 6b. Design og motivation (version 2)

- **Stil** er lavet efter skærmbilleder fra vucv.dk:
  - Mørk teal top med hvid lodret streg ved overskriften.
  - Blå kort med hvid tekst og gule «Læs mere →»-links.
  - Lysegrå lister, Inter og firkantede hjørner.
- **Billeder**: Widgetten bruger ingen fotos fra vucv.dk. Vi har ikke rettighederne, og widgetten må ikke hente noget udefra. I stedet bruger den egne streg-ikoner i samme stil som sitets ikoner.
- **Målvalg**: Målene er delt op i fire grupper:
  - drømmejob (fliser med ikoner)
  - videre uddannelse
  - en eksamen eller et fag
  - «Ved ikke endnu» (fremhævet med gult)

  Vælger man «Ved ikke endnu», bliver man spurgt om interesser med det samme.
- **«Måske noget for dig?»** (`interest_to_goals` i `matching-config.json`) er tilføjet af os. Koblingen fra interesse til mål påvirker ikke scoren. Den viser kun knapper, der skifter resultatet til et andet mål. **Vejlederne bør godkende koblingerne.**
- **«Dine næste skridt»** bygges kun af data (booking, rundvisning, ordblindekontakt, SPS, SU-vejledning og tilmelding). Trinnene om ordblind og SPS vises kun på skærmen ud fra svaret om støtte. De kommer ikke med i kopieret tekst.
- **Vejlederbåndet** anbefaler en samtale, før man tilmelder sig, når mindst én af disse gælder:
  - der er intet sikkert match
  - målet er «ved ikke»
  - et hovedforslag har en betingelse
  - man har svaret, at man har brug for støtte
- **Tonen**: Teksterne er skrevet til unge og opmuntrende. De lover ikke optagelse og indeholder ingen tal, der ikke står i data.

## 7. Åbne spørgsmål til skolen

1. Er farverne (#143f4d, #4663ac, #e7ea73, #ef6479) og fonten Inter skolens officielle? Er der et logo, vi må bruge?
2. Hvad koster professionsfagpakkerne til pædagog, sygeplejerske og socialrådgiver samt forkurset? Hvilke HF-fag koster 1.400 kr. i stedet for 550 kr.?
3. Udbydes professionsfagpakkerne kun i Albertslund eller også i Rødovre? Ligger HFx i begge byer?
4. Udbydes 2-årig HF i 2027?
5. Hvornår offentliggøres holdstarter for efteråret 2027? Hvornår er næste brobygning?
6. Tjek `program_attributes` i `matching-config.json`: Er former, steder, tempo og start rigtige for hvert program?
7. Hvad er de konkrete fag i de 19 erhvervsakademi-pakker uden egen side?
8. Hvilke nationale adgangskrav (politi, socialrådgiver, bioanalytiker, radiograf, ergoterapeut, universitet) vil skolen have med i `external_requirements`?
9. Er det rigtigt, at pensionister og personer med en videregående uddannelse kan få SU til HF-enkeltfag, hvis de opfylder timekravet? Data siger ikke andet.
10. Skal FVU-Start have sin egen indgang til folk med dansk som andetsprog på lavere niveau? Adgangskravs-PDF'en er et scannet billede og er ikke læst.
11. Vægte og tærskler i `matching-config.json` bør justeres, efter at studievejlederne har prøvet widgetten på 10–15 testpersoner.
12. Vil skolen bruge AI-laget? Det kræver en databehandleraftale, EU-region og en DPIA (se `docs/GDPR.md`).
13. Må vi bruge skolens egne fotos (fx som i «Tag din uddannelse online»-båndet) og logoet i widgetten? Så kan vi lægge dem ind som filer ved siden af scriptet.
14. Er koblingerne i `interest_to_goals` (interesse → forslag til mål) i orden?
15. Har skolen citater fra nuværende kursister (med samtykke), som vi må vise? De vil gøre widgetten mere motiverende.
