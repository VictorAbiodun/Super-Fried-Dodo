// Vercel Serverless Function for Super Dodo cloud profile save & restore.
// Stores player cowries, unlocked plantains, upgrades, and best score in Vercel Blob by username.
import { put, list } from '@vercel/blob';

const PROFILES_PATH = 'profiles.json';
const BOARD_PATH = 'leaderboard.json';

async function readJsonBlob(path, fallback) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return fallback;
  const { blobs } = await list({ prefix: path, limit: 1 });
  if (!blobs.length) return fallback;
  const res = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return fallback;
  return await res.json();
}

async function writeProfiles(map) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return false;
  await put(PROFILES_PATH, JSON.stringify(map), {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 0,
    contentType: 'application/json'
  });
  return true;
}

function sanitizeName(raw) {
  return String(raw || '').trim().replace(/[^\w\s-]/g, '').slice(0, 16);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const username = sanitizeName(req.query?.username);
      if (!username) return res.status(400).json({ error: 'Username required' });
      const key = username.toLowerCase();
      const profiles = await readJsonBlob(PROFILES_PATH, {});
      if (profiles[key]) {
        return res.status(200).json({ profile: profiles[key] });
      }
      // Fallback: if player already has a score on the leaderboard (e.g. before cloud profiles), recover best & skin
      const board = await readJsonBlob(BOARD_PATH, []);
      const row = Array.isArray(board) ? board.find((e) => e.username.toLowerCase() === key) : null;
      if (row) {
        return res.status(200).json({
          profile: {
            username: row.username,
            best: Number(row.score) || 0,
            cowries: 0,
            unlocked: row.skin && row.skin !== 'dodo' ? ['dodo', row.skin] : ['dodo'],
            skin: row.skin || 'dodo',
            pepperLvl: 0,
            emuLvl: 0,
            partyLvl: 0,
            runs: 1
          },
          fromLeaderboard: true
        });
      }
      return res.status(200).json({ profile: null });
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const username = sanitizeName(body.username);
      if (!username) return res.status(400).json({ error: 'Username required' });
      const key = username.toLowerCase();
      const profiles = await readJsonBlob(PROFILES_PATH, {});
      profiles[key] = {
        username,
        best: Math.max(0, Math.floor(Number(body.best) || 0)),
        cowries: Math.max(0, Math.floor(Number(body.cowries) || 0)),
        unlocked: Array.isArray(body.unlocked) ? body.unlocked.slice(0, 20) : ['dodo'],
        skin: String(body.skin || 'dodo').slice(0, 16),
        pepperLvl: Math.max(0, Math.min(5, Math.floor(Number(body.pepperLvl) || 0))),
        emuLvl: Math.max(0, Math.min(5, Math.floor(Number(body.emuLvl) || 0))),
        partyLvl: Math.max(0, Math.min(5, Math.floor(Number(body.partyLvl) || 0))),
        runs: Math.max(0, Math.floor(Number(body.runs) || 0)),
        updatedAt: Date.now()
      };
      await writeProfiles(profiles);
      return res.status(200).json({ ok: true });
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: 'Profile error', detail: err.message });
  }
}
