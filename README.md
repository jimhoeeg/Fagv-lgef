# «Find dit forløb» – matchmaker til Vestegnen HF & VUC

En lille guide, der kan sættes ind på en hjemmeside. Voksne svarer på 7 korte spørgsmål (2–4 minutter) og får 1–3 forslag til forløb hos Vestegnen HF & VUC (VUCV). Hvert forslag viser begrundelser, fag og niveauer, pris og SU i grove træk og næste skridt, fx tilmelding eller en samtale med en studievejleder.

> **Matchmakeren er vejledende** og erstatter ikke studievejledning. Endelig optagelse vurderes altid individuelt af skolens studievejledere.

![Skærmbillede af første trin](docs/screenshot.png)

## Indhold

- [Hurtigstart](#hurtigstart)
- [Indlejring](#indlejring)
- [Konfiguration](#konfiguration)
- [Datafil og opdatering](#datafil-og-opdatering)
- [Sådan matcher den (3 lag)](#sådan-matcher-den-3-lag)
- [Sådan tilføjer man en regel](#sådan-tilføjer-man-en-regel)
- [Tilgængelighed](#tilgængelighed)
- [Privatliv og GDPR](#privatliv-og-gdpr)
- [Valgfri AI (slået fra)](#valgfri-ai-slået-fra)
- [Test og build](#test-og-build)
- [Kendte begrænsninger](#kendte-begrænsninger)
- [Licens og ejerskab](#licens-og-ejerskab)

## Hurtigstart

Kræver Node.js 18 eller nyere.

```bash
npm install
npm test            # enhedstests + persona-tests (Vitest)
npm run validate    # tjekker datafilerne
npm run build       # laver dist/vucv-matchmaker.js (+ data, fonte og demo-sider i dist/)
npm run dev         # åbner demo/index.html i browseren
npm run test:a11y   # bygger og kører browsertests (axe, tastatur, privatliv, AI) med Playwright
```

Demo efter build: `node scripts/serve.mjs dist` og åbn <http://localhost:4173/index.html>. Vejledertilstanden får du ved at tilføje `?advisor=1` til adressen.

## Indlejring

Upload indholdet af `dist/` til en mappe på webserveren, fx `/vucv/`:

```
vucv-matchmaker.js   vestegnen.json   matching-rules.json   matching-config.json   fonts/   embed.html
```

### 1. Script og custom element (anbefalet)

```html
<script src="/vucv/vucv-matchmaker.js" defer></script>
<vucv-matchmaker data-src="/vucv/vestegnen.json"></vucv-matchmaker>
```

Widgetten ligger i Shadow DOM. Skolens tema-CSS påvirker den derfor ikke, og widgettens CSS påvirker ikke resten af siden. Fontene (Inter) hentes fra `fonts/` ved siden af scriptet. Der er ingen kald til Google Fonts eller CDN'er.

### 2. Iframe

```html
<iframe id="vucv" src="/vucv/embed.html" title="Find dit forløb" style="width:100%;border:0"></iframe>
<script>
  // Auto-højde: iframen sender KUN sin højde (ingen persondata)
  addEventListener('message', function (e) {
    if (e.data && e.data.type === 'vucv-matchmaker:height') {
      document.getElementById('vucv').style.height = e.data.height + 'px';
    }
  });
</script>
```

### 3. GitHub Pages (prøveside)

`index.html` i roden er en ren side med kun widgetten. Den henter filerne i `site/`.

1. Byg siden med `npm run build:site`, og commit `site/`.
2. Gå til **Settings → Pages** på GitHub.
3. Under **Source** vælger du **Deploy from a branch**.
4. Vælg grenen og mappen **/ (root)**, og tryk **Save**.
5. Efter et par minutter ligger siden på `https://<bruger>.github.io/<repo>/`.

Når du ændrer kode eller data, kører du `npm run build:site` igen og committer. Så opdaterer Pages siden. Filen `.nojekyll` sørger for, at GitHub viser `index.html` og ikke README.

### WordPress

Tilføj en blok af typen **«Brugerdefineret HTML»** og indsæt de to linjer fra metode 1 (eller iframe-koden fra metode 2). Filerne skal ligge et sted, hvor WordPress må hente dem fra, fx `/wp-content/uploads/vucv/`. Ret så stierne i de to linjer til.

## Konfiguration

| Attribut | Betydning |
|---|---|
| `data-src` | Adresse på `vestegnen.json`. Kan den ikke hentes, bruges en kopi, der er bygget ind i scriptet. |
| `data-matching-config` | (valgfri) Adresse på en anden `matching-config.json`. Standard: indbygget. |
| `data-rules` | (valgfri) Adresse på en anden `matching-rules.json`. Standard: indbygget. |
| `data-ai-endpoint` | (valgfri) Adresse på skolens AI-proxy. Tom = AI er slået fra. Virker kun med AI-bundlen. |
| `data-theme` | (valgfri) `kontrast` giver ekstra høj kontrast. |
| `data-advisor` | (valgfri) `1` viser vejlederlaget (det samme som `?advisor=1`). |

Farver og skrift er CSS-variabler, som kan overstyres fra værtssiden:

```css
vucv-matchmaker { --vucv-primary: #143f4d; --vucv-link: #4663ac; --vucv-accent: #e7ea73; }
```

Farverne er udledt af skolens stylesheet og skal bekræftes af skolen.

## Datafil og opdatering

| Fil | Indhold |
|---|---|
| `data/vestegnen.json` | Alle data fra vucv.dk (hentet 8. december 2026): programmer, 63 fag, 11 fagpakker, økonomi, kalender, kontakter, eksterne adgangskrav, kendte huller. |
| `data/matching-rules.json` | Reglerne (lag 1 + boost/straf). |
| `data/matching-config.json` | Vægte, tærskler og koblinger (mål → ruter, programmernes egenskaber, interesser → fag). |
| `data/schema.json` | JSON Schema til `npm run validate`. |
| `data/CHANGELOG.md` | Ændringslog for data. |
| `data/kilder/vestegnen_data_fuld.json` | Den fulde, uændrede kildefil med længere tekster (bruges ikke af widgetten). |

Personalet kan selv rette i filerne. Se **[docs/OPDATERING.md](docs/OPDATERING.md)** for en vejledning uden kode. Kør altid `npm run validate` bagefter. Den giver forståelige fejl på dansk, fx «Faget 'psykologi-c-b' mangler feltet 'url'».

## Sådan matcher den (3 lag)

Hele matchningen er **deterministisk og forklarlig**. Der bruges ingen AI.

1. **Hårde regler (egnethed)**. Hvert forløb får status `eligible`, `conditional`, `blocked` eller `not_offered`. Reglerne er data, ikke kode, og læses af en lille regelmotor uden `eval` (`src/engine/rules.ts`). Kun klare regler blokerer, fx at man ikke kan tage en fagpakke med en gymnasial eksamen. Forløb, der ikke udbydes (2-årig HF, SOF, GSK), anbefales aldrig. De vises kun under «Hvorfor ikke …?».
2. **Pointscore (præference)**. Der gives 0–100 point ud fra mål, parathed, undervisningsform, sted, tempo og timer, start, SU og interesser/støtte. Vægtene står i `matching-config.json`. Brugeren ser aldrig tallet, kun «Passer rigtig godt / godt / måske» og 2–4 begrundelser med ✔/⚠.
3. **Fag og niveauer**. For hvert forslag findes den korteste kæde af kurser, fx Matematik B = Matematik 0-C + Matematik C-B. Fag, brugeren allerede har bestået, markeres som dækket.

Vejledertilstanden (`?advisor=1`) viser for hver anbefaling regel-id'er, kilder, pointfordeling og kendte huller i data.

## Sådan tilføjer man en regel

En regel ser sådan ud:

```json
{
  "id": "COND-EKSEMPEL-avu",
  "program": "avu",
  "effect": "condition",
  "when": { "all": [ { "field": "age_band", "op": "eq", "value": "18_24" }, { "field": "employed20", "op": "isFalse" } ] },
  "msg_da": "Tal med en vejleder om du kan få en undtagelse.",
  "source": "https://vucv.dk/uddannelse/9-10-klasse-avu/"
}
```

- `effect` kan være `block` (ikke muligt), `condition` (muligt, men med forbehold), `info` (ekstra oplysning), `penalty` eller `boost`. De to sidste kræver feltet `points`.
- `when` bruger `all`, `any` og `not` samt felttests med `eq`, `in`, `has`, `isTrue`, `isFalse`, `unknown` og `gte`. `{"all": []}` betyder «altid».
- Felterne er svarene fra spørgeflowet (fx `goal`, `education`, `age_band`, `support`) og de afledte felter (`has_gymnasial_exam`, `has_higher_ed`, `has_eud`, `needs_9_10`, `is_dansk_andetsprog`, `avu_age_ok`, `ordblind_flag`, `psykisk_saarbar`, `ea_has_own_page`).
- `program: "*"` betyder, at reglen gælder alle kandidat-forløb.

Kør bagefter `npm run validate` og `npm test`. Testen af reglerne laver automatisk en positiv og en negativ test for hver regel.

## Tilgængelighed

Løsningen er bygget efter WCAG 2.1 AA: semantisk HTML, `fieldset`/`legend`, synlige labels, fejl koblet med `aria-describedby`, fokus på trinnets overskrift ved skift, `aria-live` til fremdrift, fokusring på 3 px, mål på mindst 44×44 px, `prefers-reduced-motion` og ingen information kun via farve. Automatiske tests med axe-core på 320 px og 1280 px, en test der kun bruger tastatur, og en kontrasttest. Se **[docs/TILGAENGELIGHED.md](docs/TILGAENGELIGHED.md)** (indeholder også den manuelle tjekliste).

## Privatliv og GDPR

- Svar gemmes **kun i hukommelsen**. Der bruges ingen cookies, ingen localStorage og ingen URL-parametre, og der sker ingen sporing.
- Der laves kun netværkskald efter scriptet, datafilen og de selvhostede fonte. Det tjekkes automatisk i en test.
- Følsomme spørgsmål (ordblind, psykisk sårbar, opholdstilladelse) er frivillige og har altid «Jeg vil helst ikke sige det».

Se **[docs/GDPR.md](docs/GDPR.md)**.

## Valgfri AI (slået fra)

AI kan kun skrive en venlig forklaring af et resultat, som reglerne allerede har bestemt. AI'en vælger aldrig forløb. Laget er **ikke med i den normale bundle**, og det tjekker build-scriptet. Sådan slår du det til:

1. Kør skolens egen proxy (eksempel i `server-example/`). API-nøglen ligger kun hos proxyen.
2. `npm run build:ai` → `dist/vucv-matchmaker.ai.js`.
3. Indlejr med `data-ai-endpoint="https://…/api/explain"`.

Kun et anonymt, grovkornet objekt sendes. Helbreds- og støtteoplysninger sendes aldrig. Skolen skal have en databehandleraftale (DPA) med AI-leverandøren. Se `docs/GDPR.md`.

## Test og build

| Kommando | Hvad |
|---|---|
| `npm test` | 245 enheds-, regel-, data- og persona-tests (Vitest) |
| `npm run test:a11y` | Bygger begge bundles og kører 18 browsertests (Playwright + axe) |
| `npm run validate` | Validerer datafilerne |
| `npm run build` | Bygger `dist/`. Tjekker at koden er ≤ 60 KB gzip, og at der ikke er AI-kode med |
| `npm run lint` | TypeScript-tjek |
| `npm run format` | Prettier |

Bundlen fylder ca. 57 KB gzip. Heraf er ca. 29 KB den indbyggede reservekopi af data, og ca. 28 KB er koden.

## Kendte begrænsninger

Se også `gaps_and_unverified` i datafilen og **[docs/ANTAGELSER.md](docs/ANTAGELSER.md)**.

- **Priser pr. fag, hold-/startdatoer pr. fag og kursuspladser** ligger i tilmeldingssystemet `tilmeld.vucv.dk`, som ikke kunne læses automatisk. Sitet oplyser kun generelle priser (HF 550–1.400 kr pr. fag; AVU 150 kr pr. niveau). Hvor data mangler, siger widgetten «Det ved vi ikke endnu – spørg en studievejleder».
- **Nationale adgangskrav** er kun verificeret for pædagog, sygeplejerske og folkeskolelærer (uddrag af BEK 310/2026). Politi, socialrådgiver, bioanalytiker m.fl. er **ikke** verificeret. Widgetten viser «tjek ug.dk».
- **Uklarheder på sitet**: hvor pakkerne udbydes (Albertslund eller Albertslund/Rødovre), hvor HFx ligger, at 2-årig HF stadig står som tilbud men «udbydes ikke», og en forældet brobygningsdato.
- **Skolens officielle farver og logo** er udledt af stylesheetet og skal bekræftes.
- **Startdatoer for efteråret 2027** er ikke offentliggjort endnu (kun forår 2027 og «august» generelt).

## Licens og ejerskab

Koden og datafilerne tilhører Vestegnen HF & VUC. Alle rettigheder forbeholdes. Data er gengivet fra skolens offentlige hjemmeside (<https://vucv.dk/>). Fonten Inter er under SIL Open Font License (se `dist/fonts/LICENSE-Inter.txt`).
