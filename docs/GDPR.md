# Privatliv og GDPR

## Kort privatlivstekst (vises i widgetten)

> Dine svar bliver kun i din browser. Vi gemmer ingenting, og vi sender ingenting videre.

Ved de frivillige spørgsmål om støtte står der:

> Det bruger vi kun til at vise dig de rigtige tilbud. Det gemmes ikke.

## Sådan behandles data (standard: AI slået fra)

| Princip | Hvordan |
|---|---|
| Dataminimering | Der spørges kun om det, matchningen bruger. Følsomme spørgsmål er frivillige og har «Jeg vil helst ikke sige det». |
| Ingen lagring | Svarene ligger kun i browserens hukommelse, så længe siden er åben. Der bruges ingen cookies, ingen localStorage/sessionStorage og ingen URL-parametre. |
| Ingen overførsel | Browseren henter kun scriptet, datafilen og fontene fra skolens egen server. Der sendes ingen svar nogen steder hen. Det tjekkes af en automatisk test (`tests/a11y/privacy.spec.ts`). |
| Ingen sporing | Der er ingen analyse-, statistik- eller tredjepartsscripts og ingen CDN'er. Fontene er selvhostede. |
| Helbredsoplysninger (Art. 9) | Ordblindhed, psykisk sårbarhed og høretab behandles **kun lokalt i browseren**. |
| Ingen automatiske afgørelser (Art. 22) | Resultatet er en vejledende anbefaling. Optagelse afgøres altid af en studievejleder, og det står tydeligt i widgetten. |

Uden AI behandler widgetten derfor ikke personoplysninger på skolens server. Webserverens almindelige adgangslog (IP-adresser ved hentning af filer) er skolens eksisterende behandling.

## Hvis AI slås til (valgfrit)

| Krav | Hvordan |
|---|---|
| Samtykke | Der skal sættes et eksplicit flueben, som ikke er sat på forhånd, før første AI-kald. Uden flueben sker der intet kald. Det testes. |
| Hvad sendes | Kun `{goal, age_band, education_summary, form_pref, location, recommended_program_ids, reasons_ids}` og eventuelt frivillig fritekst (højst 500 tegn). |
| Hvad sendes ALDRIG | Støtte-/helbredsoplysninger, opholdstilladelse, navn, e-mail, telefon, CPR eller IP-baserede data. Forløb, der i sig selv afslører helbred (HFx, HF for ordblinde, OBU, SPS, døve), fjernes fra listen. Er sådan et forløb det øverste forslag, bruges AI slet ikke. |
| Fritekst | Tjekkes i browseren for CPR-nummer, e-mail og telefonnummer og afvises, hvis noget findes. Proxyen tjekker igen. |
| Arkitektur | Browseren kalder **skolens egen proxy** (`server-example/`). API-nøglen ligger kun hos proxyen. Der logges ingen request-bodies og bruges ingen cookies. Rate-limit sker i hukommelsen ud fra et hash af IP-adressen, som ikke gemmes. |
| Mærkning | «Forklaring skrevet af AI – kan indeholde fejl. Tjek med en vejleder.» Ved fejl eller timeout efter 8 sekunder vises en regelbaseret forklaring. |

### DPIA-tjekliste for skolen (før AI slås til)

- [ ] Formål beskrevet: at forklare et regelbaseret resultat i et venligt sprog. AI træffer ingen afgørelser.
- [ ] Databehandleraftale (DPA) med AI-leverandøren er underskrevet.
- [ ] Proxyen kører i EU, og leverandørens behandling sker i EU eller under gyldigt overførselsgrundlag.
- [ ] Leverandøren bruger ikke data til træning, og opbevaringstiden er dokumenteret.
- [ ] Proxyen logger ikke request-bodies. Det er kontrolleret i hostingopsætningen.
- [ ] `ALLOWED_ORIGIN` er sat til skolens domæne.
- [ ] Privatlivstekst og samtykketekst er godkendt af skolens DPO.
- [ ] Risikovurdering af fritekst: Brugere kan skrive helbredsoplysninger trods advarsel. Accepteres risikoen, eller skal trin 8 fjernes?
- [ ] Rutine for at slå AI fra hurtigt (fjern `data-ai-endpoint`).
- [ ] Gennemgang en gang om året.
