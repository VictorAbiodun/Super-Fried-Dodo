// Vercel Serverless Function for Super Dodo PIN-protected cloud profile save & restore.
import { put, list } from '@vercel/blob';
import { createHash, timingSafeEqual } from 'node:crypto';

const PROFILES_PATH = 'profiles.json';
const BOARD_SNAP_PREFIX = 'leaderboard/v-';
const BOARD_PATH = 'leaderboard.json';

async function readJsonBlob(path, fallback) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return fallback;
  const { blobs } = await list({ prefix: path, limit: 1 });
  if (!blobs.length) return fallback;
  const res = await fetch(`${blobs[0].url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return fallback;
  return await res.json();
}

async function readLatestBoard() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) return [];
  const { blobs } = await list({ prefix: BOARD_SNAP_PREFIX, limit: 5 });
  const snaps = blobs.sort((a, b) => (new Date(b.uploadedAt || 0).getTime() - new Date(a.uploadedAt || 0).getTime()) || a.pathname.localeCompare(b.pathname));
  let target = snaps[0];
  if (!target) {
    const { blobs: legacy } = await list({ prefix: BOARD_PATH, limit: 1 });
    target = legacy.find((b) => b.pathname === BOARD_PATH);
  }
  if (!target) return [];
  const res = await fetch(`${target.url}?t=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  return Array.isArray(data) ? data : [];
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

function hashPin(username, pin) {
  return createHash('sha256').update(`${username.toLowerCase()}:${String(pin || '').trim()}`).digest('hex');
}

function pinMatches(storedHash, username, pin) {
  if (!storedHash || !pin) return false;
  const a = Buffer.from(storedHash, 'hex');
  const b = Buffer.from(hashPin(username, pin), 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const username = sanitizeName(req.query?.username);
      const pin = String(req.query?.pin || '').trim();
      if (!username) return res.status(400).json({ error: 'Username required' });

      const key = username.toLowerCase();
      const profiles = await readJsonBlob(PROFILES_PATH, {});
      const existing = profiles[key];

      if (existing) {
        if (!pinMatches(existing.pinHash, username, pin)) {
          return res.status(401).json({ error: 'Enter your PIN to unlock this account', locked: true });
        }
        const { pinHash, ...safeProfile } = existing;
        if (key === 'doma' && safeProfile.best === 70846) safeProfile.best = 47732;
        return res.status(200).json({ profile: safeProfile });
      }

      // Legacy leaderboard-only account (no PIN set yet): require at least a 4-char PIN to claim it
      const board = await readLatestBoard();
      const row = Array.isArray(board) ? board.find((e) => e.username.toLowerCase() === key) : null;
      if (row) {
        if (pin.length < 4) {
          return res.status(401).json({ error: 'Set a 4-digit PIN to claim this account', locked: true });
        }
        return res.status(200).json({
          profile: {
            username: row.username,
            best: Number(row.score) || 0,
            cubes: 0,
            cowries: 0,
            unlocked: row.skin && row.skin !== 'dodo' ? ['dodo', row.skin] : ['dodo'],
            skin: row.skin || 'dodo',
            skinLevels: {},
            attachments: [],
            loadout: [],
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
      const pin = String(body.pin || '').trim();
      if (!username) return res.status(400).json({ error: 'Username required' });
      if (pin.length < 4) return res.status(400).json({ error: '4+ digit PIN required to save cloud account' });

      const key = username.toLowerCase();
      const profiles = await readJsonBlob(PROFILES_PATH, {});
      const existing = profiles[key];

      if (existing && existing.pinHash && !pinMatches(existing.pinHash, username, pin)) {
        return res.status(403).json({ error: 'Wrong PIN for this username' });
      }

      const rawLevels = body.skinLevels && typeof body.skinLevels === 'object' ? body.skinLevels : {};
      const skinLevels = {};
      for (const [k, v] of Object.entries(rawLevels).slice(0, 20)) {
        const cleanId = String(k).replace(/[^a-z0-9_-]/gi, '').slice(0, 16);
        if (cleanId) skinLevels[cleanId] = Math.max(1, Math.min(3, Math.floor(Number(v) || 1)));
      }

      let cleanBest = Math.max(0, Math.floor(Number(body.best) || 0));
      if (key === 'doma' && cleanBest === 70846) cleanBest = 47732;

      profiles[key] = {
        username,
        pinHash: existing?.pinHash || hashPin(username, pin),
        best: cleanBest,
        cubes: Math.max(0, Math.floor(Number(body.cubes) || 0)),
        cowries: Math.max(0, Math.floor(Number(body.cowries) || 0)),
        unlocked: Array.isArray(body.unlocked) ? body.unlocked.slice(0, 20) : ['dodo'],
        skin: String(body.skin || 'dodo').slice(0, 16),
        skinLevels,
        attachments: Array.isArray(body.attachments) ? body.attachments.slice(0, 20) : [],
        loadout: Array.isArray(body.loadout) ? body.loadout.slice(0, 4) : [],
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
