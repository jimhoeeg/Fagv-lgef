/*
 * EKSEMPEL: lille Node-server med POST /api/explain. Ingen afhængigheder.
 *   ANTHROPIC_API_KEY=... ALLOWED_ORIGIN=https://vucv.dk node server-example/server.mjs
 * Bemærk: Ingen logning af indhold. IP bruges kun i hukommelsen til rate-limit og gemmes ikke.
 */
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { handle } from './explain.mjs';

const PORT = Number(process.env.PORT || 8787);
const ORIGIN = process.env.ALLOWED_ORIGIN || 'https://vucv.dk';

createServer(async (req, res) => {
  const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store' };
  if (req.method === 'OPTIONS') return res.writeHead(204, cors).end();
  if (req.method !== 'POST' || req.url !== '/api/explain') return res.writeHead(404, cors).end();
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4000) return res.writeHead(413, cors).end();
  }
  let body;
  try { body = JSON.parse(raw); } catch { return res.writeHead(400, cors).end(); }
  // Rate-limit-nøgle: hash af IP, kun i hukommelsen
  const key = createHash('sha256').update(String(req.socket.remoteAddress)).digest('hex').slice(0, 16);
  const out = await handle(body, key);
  res.writeHead(out.status, { ...cors, 'Content-Type': 'application/json; charset=utf-8' }).end(JSON.stringify(out.body));
}).listen(PORT, () => console.log(`AI-proxy-eksempel lytter på port ${PORT} (POST /api/explain)`));
