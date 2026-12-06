// Vercel Serverless Function for Super Dodo global leaderboard.
// Uses immutable inverted-timestamp Vercel Blob snapshots for instant read-after-write consistency:
// - Every write creates a brand-new immutable URL (0s stale CDN cache, unlike overwriting one URL)
// - Inverted timestamp keys guarantee list({ prefix, limit: 10 }) ALWAYS returns the newest snapshots first
// - Concurrent writes within 8s are automatically merged so simultaneous runs never overwrite each other
// - Immutable snapshot URLs are safely cached in warm instance RAM for single-hop GET latency
import { put, list, del } from '@vercel/blob';

const SNAP_PREFIX = 'leaderboard/v-';
const LEGACY_PATH = 'leaderboard.json';
const MAX_STAMP = 99999999999999; // ~year 5138; inverted key sorts newest-first in list()
const TOP_LIMIT = 20;
const STORE_LIMIT = 150;
const CONCURRENT_WINDOW_MS = 8000;
const PRUNE_AGE_MS = 15000;

function sanitizeName(raw) {
  return String(raw || '')
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, ' ')
    .slice(0, 16);
}

function sanitizeSkin(raw) {
  return String(raw || 'dodo').replace(/[^a-z0-9_-]/gi, '').slice(0, 16) || 'dodo';
}

function sanitizeScore(raw) {
  return Math.max(0, Math.min(9999999, Math.floor(Number(raw) || 0)));
}

function sanitizeZone(raw) {
  const z = Math.floor(Number(raw) || 0);
  return z > 0 ? Math.min(99, z) : 1;
}

function mergeEntries(lists) {
  const byKey = new Map();
  for (const arr of lists) {
    if (!Array.isArray(arr)) continue;
    for (const item of arr) {
      if (!item || typeof item !== 'object') continue;
      const username = sanitizeName(item.username);
      const score = sanitizeScore(item.score);
      if (!username || score <= 0) continue;
      const key = username.toLowerCase();
      const skin = sanitizeSkin(item.skin);
      const zone = sanitizeZone(item.zone);
      const ts = Number(item.ts) || 0;
      const prev = byKey.get(key);
      if (!prev) {
        byKey.set(key, { username, score, skin, zone, ts });
      } else if (score > prev.score) {
        byKey.set(key, { username, score, skin, zone: Math.max(zone, prev.zone || 1), ts: ts || prev.ts });
      } else if (score === prev.score && ts > prev.ts) {
        byKey.set(key, { username, score, skin, zone: Math.max(zone, prev.zone || 1), ts });
      }
    }
  }
  const merged = Array.from(byKey.values());
  merged.sort((a, b) => (b.score - a.score) || ((a.ts || 0) - (b.ts || 0)));
  return merged.slice(0, STORE_LIMIT);
}

function getSnapCache() {
  if (!globalThis.__dodoSnapCache) globalThis.__dodoSnapCache = new Map();
  return globalThis.__dodoSnapCache;
}

async function fetchImmutableJson(url) {
  const cache = getSnapCache();
  if (cache.has(url)) return cache.get(url);
  const res = await fetch(url, { cache: 'no-store' });
  if (!res.ok) return [];
  const data = await res.json();
  const arr = Array.isArray(data) ? data : [];
  if (cache.size > 12) {
    const firstKey = cache.keys().next().value;
    cache.delete(firstKey);
  }
  cache.set(url, arr);
  return arr;
}

async function readBoard() {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    if (!globalThis.__dodoBoard) globalThis.__dodoBoard = [];
    return { entries: mergeEntries([globalThis.__dodoBoard]), snaps: [], shared: false };
  }

  // Inverted timestamp prefix puts the newest snapshots at the very front of list()
  const { blobs } = await list({ prefix: SNAP_PREFIX, limit: 12 });
  const snaps = blobs.sort((a, b) => {
    const ta = new Date(a.uploadedAt || 0).getTime();
    const tb = new Date(b.uploadedAt || 0).getTime();
    return (tb - ta) || a.pathname.localeCompare(b.pathname);
  });

  if (snaps.length === 0) {
    // Seamless one-time fallback to legacy leaderboard.json so zero existing scores are lost
    const { blobs: legacyBlobs } = await list({ prefix: LEGACY_PATH, limit: 1 });
    const legacy = legacyBlobs.find((b) => b.pathname === LEGACY_PATH);
    if (!legacy) return { entries: [], snaps: [], shared: true };
    const res = await fetch(`${legacy.url}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return { entries: [], snaps: [], shared: true };
    const data = await res.json();
    return { entries: mergeEntries([data]), snaps: [], shared: true };
  }

  const newest = snaps[0];
  const newestTs = new Date(newest.uploadedAt || 0).getTime();
  // Merge any concurrent snapshots written within 8s of the newest so simultaneous runs never collide
  const recentSnaps = snaps.filter((b, idx) => {
    if (idx === 0) return true;
    if (idx >= 3) return false;
    const bt = new Date(b.uploadedAt || 0).getTime();
    return Math.abs(newestTs - bt) <= CONCURRENT_WINDOW_MS;
  });

  if (recentSnaps.length === 1 && globalThis.__dodoBoardCache?.url === newest.url) {
    return { entries: globalThis.__dodoBoardCache.entries, snaps, shared: true };
  }

  const chunks = await Promise.all(recentSnaps.map((b) => fetchImmutableJson(b.url)));
  let entries = mergeEntries(chunks);

  // One-time balance rollback: restore Doma's pre-rebalance 70,846 multi-shield run back to previous 47,732 PB
  const opIdx = entries.findIndex(
    (e) => e.username.toLowerCase() === 'doma' && e.score === 70846 && e.skin === 'boli' && e.ts === 1796583066290
  );
  if (opIdx >= 0) {
    entries[opIdx] = { username: 'Doma', score: 47732, skin: 'ata', zone: 1, ts: 1796511179269 };
    entries = mergeEntries([entries]);
    await writeBoard(entries, []);
    const oldUrls = snaps.map((b) => b.url);
    if (oldUrls.length) await del(oldUrls).catch(() => {});
    return { entries, snaps: [], shared: true };
  }

  if (recentSnaps.length === 1) {
    globalThis.__dodoBoardCache = { url: newest.url, entries };
  }
  return { entries, snaps, shared: true };
}

async function writeBoard(entries, existingSnaps = []) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    globalThis.__dodoBoard = entries;
    return false;
  }

  const invStamp = String(Math.max(0, MAX_STAMP - Date.now())).padStart(14, '0');
  const rand = Math.random().toString(36).slice(2, 7);
  const path = `${SNAP_PREFIX}${invStamp}-${rand}.json`;

  const blob = await put(path, JSON.stringify(entries), {
    access: 'public',
    addRandomSuffix: false,
    contentType: 'application/json',
    cacheControlMaxAge: 31536000
  });

  getSnapCache().set(blob.url, entries);
  globalThis.__dodoBoardCache = { url: blob.url, entries };

  // Periodically prune old snapshots once >= 5 accumulate, keeping the 2 most recent for concurrent readers
  if (existingSnaps.length >= 5) {
    const now = Date.now();
    const staleUrls = existingSnaps
      .slice(2)
      .filter((b) => now - new Date(b.uploadedAt || 0).getTime() > PRUNE_AGE_MS)
      .map((b) => b.url);
    if (staleUrls.length) {
      await del(staleUrls).catch(() => {});
    }
  }

  return true;
}

function buildPayload(allEntries, username, shared, extraMe = null) {
  const top = allEntries.slice(0, TOP_LIMIT);
  const totalPlayers = allEntries.length;
  const cutoffScore = totalPlayers >= TOP_LIMIT ? allEntries[TOP_LIMIT - 1].score : 0;
  let me = null;

  const clean = sanitizeName(username);
  if (clean) {
    const key = clean.toLowerCase();
    const idx = allEntries.findIndex((e) => e.username.toLowerCase() === key);
    if (idx >= 0) {
      const aboveEntry = idx > 0 ? allEntries[idx - 1] : null;
      me = {
        rank: idx + 1,
        ...allEntries[idx],
        inTop20: idx < TOP_LIMIT,
        above: aboveEntry
          ? {
              rank: idx,
              username: aboveEntry.username,
              score: aboveEntry.score,
              gap: Math.max(1, aboveEntry.score - allEntries[idx].score + 1)
            }
          : null,
        ...(extraMe || {})
      };
    } else if (extraMe) {
      me = { rank: null, inTop20: false, above: null, ...extraMe };
    }
  }

  return {
    entries: top,
    totalPlayers,
    cutoffScore,
    me,
    updatedAt: Date.now(),
    shared
  };
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');

  try {
    if (req.method === 'GET') {
      const username = sanitizeName(req.query?.username);
      const { entries, shared } = await readBoard();
      return res.status(200).json(buildPayload(entries, username, shared));
    }

    if (req.method === 'POST') {
      const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const username = sanitizeName(body.username);
      const score = sanitizeScore(body.score);
      const skin = sanitizeSkin(body.skin);
      const zone = sanitizeZone(body.zone);

      if (!username || score <= 0) {
        return res.status(400).json({ error: 'Valid username and positive score required' });
      }

      const { entries, snaps, shared: readShared } = await readBoard();
      const key = username.toLowerCase();
      const prevIdx = entries.findIndex((e) => e.username.toLowerCase() === key);
      const prevBest = prevIdx >= 0 ? entries[prevIdx].score : 0;

      let changed = false;
      let improved = false;

      if (prevIdx >= 0) {
        const cur = entries[prevIdx];
        if (score > cur.score) {
          entries[prevIdx] = {
            username,
            score,
            skin,
            zone: Math.max(zone, cur.zone || 1),
            ts: Date.now()
          };
          changed = true;
          improved = true;
        } else if (cur.skin !== skin || zone > (cur.zone || 1)) {
          entries[prevIdx] = {
            ...cur,
            username,
            skin,
            zone: Math.max(zone, cur.zone || 1)
          };
          changed = true;
        }
      } else {
        entries.push({ username, score, skin, zone, ts: Date.now() });
        changed = true;
        improved = true;
      }

      const sorted = mergeEntries([entries]);
      const newIdx = sorted.findIndex((e) => e.username.toLowerCase() === key);
      const rankDelta = prevIdx >= 0 && newIdx >= 0 ? (prevIdx - newIdx) : null;

      let shared = readShared;
      if (changed) {
        shared = await writeBoard(sorted, snaps);
      }

      return res.status(200).json(
        buildPayload(sorted, username, shared, {
          improved,
          isNewEntry: prevIdx < 0,
          previousBest: prevBest,
          submittedScore: score,
          rankDelta
        })
      );
    }

    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    return res.status(500).json({ error: 'Leaderboard error', detail: err.message });
  }
}
