// Vercel Serverless Function for Super Dodo global leaderboard.
// Zero dependencies: uses Upstash/Vercel KV REST API if configured, otherwise warm in-memory store.

const KEY = 'super_dodo_leaderboard_v1';
const MAX_ENTRIES = 25;

function getKvConfig() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? { url: url.replace(/\/$/, ''), token } : null;
}

async function kvGet(kv) {
  const res = await fetch(`${kv.url}/get/${encodeURIComponent(KEY)}`, {
    headers: { Authorization: `Bearer ${kv.token}` }
  });
  if (!res.ok) throw new Error('KV read failed');
  const data = await res.json();
  if (!data.result) return [];
  return typeof data.result === 'string' ? JSON.parse(data.result) : data.result;
}

async function kvSet(kv, entries) {
  const res = await fetch(`${kv.url}/set/${encodeURIComponent(KEY)}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${kv.token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(JSON.stringify(entries))
  });
  if (!res.ok) throw new Error('KV write failed');
}

function getMemoryBoard() {
  if (!globalThis.__dodoBoard) globalThis.__dodoBoard = [];
  return globalThis.__dodoBoard;
}

function sanitizeName(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .slice(0, 16);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const kv = getKvConfig();

  try {
    if (req.method === 'GET') {
      const entries = kv ? await kvGet(kv) : getMemoryBoard();
      return res.status(200).json({ entries, shared: Boolean(kv) });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const username = sanitizeName(body.username);
      const score = Math.max(0, Math.min(9999999, Math.floor(Number(body.score) || 0)));
      const skin = String(body.skin || 'dodo').replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'dodo';

      if (!username || score <= 0) {
        return res.status(400).json({ error: 'Valid username and positive score required' });
      }

      const entries = kv ? await kvGet(kv) : getMemoryBoard();
      const idx = entries.findIndex((e) => e.username.toLowerCase() === username.toLowerCase());
      if (idx >= 0) {
        if (score > entries[idx].score) {
          entries[idx] = { username, score, skin, ts: Date.now() };
        }
      } else {
        entries.push({ username, score, skin, ts: Date.now() });
      }

      entries.sort((a, b) => b.score - a.score);
      const trimmed = entries.slice(0, MAX_ENTRIES);

      if (kv) await kvSet(kv, trimmed);
      else globalThis.__dodoBoard = trimmed;

      return res.status(200).json({ entries: trimmed, shared: Boolean(kv) });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: 'Leaderboard error', detail: err.message });
  }
}
