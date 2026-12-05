// Vercel Serverless Function for Super Dodo global leaderboard.
// Persists globally via Vercel Blob (BLOB_READ_WRITE_TOKEN), automatically provisioned on Vercel.
import { put, list } from '@vercel/blob';

const BLOB_PATH = 'leaderboard.json';
const MAX_ENTRIES = 20;

async function readBoard() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    if (!globalThis.__dodoBoard) globalThis.__dodoBoard = [];
    return { entries: globalThis.__dodoBoard, shared: false };
  }
  const { blobs } = await list({ prefix: BLOB_PATH, limit: 1 });
  if (!blobs.length) return { entries: [], shared: true };
  const res = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return { entries: [], shared: true };
  const data = await res.json();
  return { entries: Array.isArray(data) ? data : [], shared: true };
}

async function writeBoard(entries) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    globalThis.__dodoBoard = entries;
    return false;
  }
  await put(BLOB_PATH, JSON.stringify(entries), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
    contentType: 'application/json'
  });
  return true;
}

function sanitizeName(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .slice(0, 16);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const { entries, shared } = await readBoard();
      return res.status(200).json({ entries: entries.slice(0, MAX_ENTRIES), shared });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const username = sanitizeName(body.username);
      const score = Math.max(0, Math.min(9999999, Math.floor(Number(body.score) || 0)));
      const skin = String(body.skin || 'dodo').replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'dodo';

      if (!username || score <= 0) {
        return res.status(400).json({ error: 'Valid username and positive score required' });
      }

      const { entries } = await readBoard();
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
      const shared = await writeBoard(trimmed);

      return res.status(200).json({ entries: trimmed, shared });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: 'Leaderboard error', detail: err.message });
  }
}
