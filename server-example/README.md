# Eksempel: AI-proxy (valgfri)

AI-laget er **slået fra** som standard og er ikke med i den normale bundle. Denne mappe viser, hvordan skolen kan køre sin egen lille proxy, hvis den vil have AI-skrevne forklaringer.

- `explain.mjs` – logikken: filtrerer input til det anonyme objekt, afviser personoplysninger, rate-limit i hukommelsen, kalder AI-tjenesten med `prompt.da.txt`.
- `server.mjs` – lille Node-server uden afhængigheder (`POST /api/explain`). Kan også pakkes som serverless-funktion: kald `handle(body, nøgle)`.
- `prompt.da.txt` – system-prompten.

Kør (kun til test):

```bash
ANTHROPIC_API_KEY=... ALLOWED_ORIGIN=https://vucv.dk node server-example/server.mjs
npm run build:ai   # laver dist/vucv-matchmaker.ai.js
```

Indlejr så med `<vucv-matchmaker data-src="/vucv/vestegnen.json" data-ai-endpoint="https://din-proxy.example/api/explain">` og scriptet `vucv-matchmaker.ai.js`.

**Før brug:** databehandleraftale (DPA) med AI-leverandøren, EU-region, DPIA-tjekliste i `docs/GDPR.md`. Model vælges med `AI_MODEL` (standard: `claude-sonnet-5-5`).
