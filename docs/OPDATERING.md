# Sådan opdaterer du data (uden at kode)

Alle oplysninger, som matchmakeren bruger, står i tre tekstfiler i mappen `data/`:

| Fil | Hvad står der |
|---|---|
| `vestegnen.json` | Forløb, fag, pakker, priser, kontakter, datoer |
| `matching-rules.json` | Reglerne (hvem kan optages, forbehold) |
| `matching-config.json` | Vægte og koblinger (fx hvilke forløb der passer til hvilket mål) |

Filerne er i JSON-format. Det er almindelig tekst, men med faste tegn: `{ }`, `[ ]`, `"…"` og kommaer. Brug en teksteditor som VS Code eller Notepad++, **ikke** Word.

## Gyldne regler

1. Ret kun **teksten mellem anførselstegnene** eller tal. Slet ikke `{ } [ ] , :`.
2. Lav en kopi af filen, før du retter.
3. Kør **`npm run validate`** bagefter. Den fortæller på dansk, hvis noget er galt, fx:
   `vestegnen.json: Faget 'psykologi-c-b' mangler feltet 'url'`
4. Skriv i `data/CHANGELOG.md`, hvad du har ændret, og hvornår.
5. Opdater `meta.retrieved` (se nedenfor).
6. Upload filen til webserveren (samme mappe som før, fx `/vucv/vestegnen.json`).

## Typiske rettelser

### Ret en pris

Find programmet i `vestegnen.json` (søg fx efter `"id": "basispakken"`) og ret i `price`:

```json
"price": { "total_dkk": 600, "computer_deposit_dkk": 700 },
```

For en fagpakke: Find pakken under `profession_packages` og ret `"fee_dkk": null` til fx `"fee_dkk": 2200`.

### Ret start eller sted for et fag

Find faget under `subjects` (søg efter fx `"id": "dansk-0-a"`):

```json
"hold_sted": ["Albertslund", "Rødovre"],
"hold_start": "Holdstart august 2027",
```

### Tilføj et fag

Kopiér et lignende fag under `subjects` og ret felterne. Disse felter skal være med:

| Felt | Eksempel | Bemærkning |
|---|---|---|
| `id` | `"spansk-b-a"` | Små bogstaver, tal og bindestreg. Skal være unikt. |
| `titel` | `"Spansk B-A"` | |
| `familie` | `"spansk"` | Samme som de andre fag i faget. Bruges til at finde kæder (0-C → C-B …). |
| `gruppe` | `"HF-enkeltfag"` | Eller `"AVU (9./10. klasse)"` |
| `fra_niveau` / `til_niveau` | `"B"` / `"A"` | `ingen`, `basis/ingen`, `G`, `FED`, `D`, `C`, `B`, `A` |
| `former` | `["holdundervisning", "e-learning"]` | |
| `adgang` | `"TB"` | Kode (T0/TB/TC) eller tekst |
| `url` | `"https://vucv.dk/fag/spansk-b-a/"` | Skal starte med `https://vucv.dk/` |
| `tilmeld` | `"https://tilmeld.vucv.dk/?list=2&FreeText=spansk"` | Skal starte med `https://tilmeld.vucv.dk/` |

Husk kommaet mellem fagene.

### Marker et forløb som «udbydes ikke»

1. I `vestegnen.json`: Sæt `"offered": false` på programmet og skriv en forklaring i `"status"`.
2. I `matching-config.json`: Flyt programmets id fra `program_roles.candidates` til `program_roles.not_offered`.
3. I `matching-rules.json`: Tilføj en regel som `NOTOFFERED-hf-2aarig` (kopiér den og ret `id` og `program`).

Så bliver forløbet aldrig anbefalet. Det vises kun roligt under «Hvorfor ikke …?».

### Marker noget som verificeret

Tilføj `"verified": true, "last_verified": "2027-01-15"` på et program eller fag. Vejlederlaget (`?advisor=1`) viser «Mangler verificering» ved alt, der ikke er verificeret.

### Opdater datoen for data

Øverst i `vestegnen.json`:

```json
"meta": { "retrieved": "2027-01-15", …
```

Widgetten viser «Data sidst opdateret: …» og advarer brugerne, når data er mere end 180 dage gamle.

## Kør valideringen

Kræver Node.js (spørg IT). I projektmappen:

```bash
npm install        # kun første gang
npm run validate
```

«✔ Datafilerne er i orden.» betyder, at du kan uploade. «Bemærkninger» er ikke fejl. De er kun til orientering, fx eksterne links, du bør tjekke.

## Hvis noget går galt

- **«kan ikke læses som JSON»**: Der mangler typisk et komma, et anførselstegn eller en klamme. Se linjen før det sted, fejlen nævner.
- **Widgetten viser «Vi kunne ikke hente oplysningerne»**: Filen er ikke uploadet det rigtige sted. Widgetten bruger dog sin indbyggede kopi, hvis den ikke kan hente filen.
- Kan du ikke løse det: Læg den gamle kopi tilbage.
