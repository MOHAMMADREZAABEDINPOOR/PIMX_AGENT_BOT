// ─────────────────────────────────────────────
// 🗂 Cloudflare D1 & KV Storage Layer + Isolate Hot Cache
// دیتابیس رابطه‌ای D1 به عنوان ذخیره‌ساز اصلی (با سقف ۱۰۰,۰۰۰ نوشتن در روز)
// همراه با کش حافظه موقت ایزوله برای کاهش شدید تاخیر خواندن در Worker
// ─────────────────────────────────────────────

const P = "pf:";
const HOT_TTL_MS = 8000;
const HOT_MAX_KEYS = 250;
const HOT_PREFIXES = ["providers:index", "models:index", "provider:", "model:", "settings:", "agents:index", "agent:"];

const _storeCaches = new WeakMap();

function getCache(env) {
  const anchor = env?.DB || env?.BOT_KV || env;
  if (!anchor || typeof anchor !== "object") return null;
  let c = _storeCaches.get(anchor);
  if (!c) {
    c = new Map();
    _storeCaches.set(anchor, c);
  }
  return c;
}

function isHotKey(key) {
  for (let i = 0; i < HOT_PREFIXES.length; i++) {
    if (key.startsWith(HOT_PREFIXES[i])) return true;
  }
  return false;
}

function cacheRead(env, key) {
  if (!isHotKey(key)) return undefined;
  const c = getCache(env);
  if (!c) return undefined;
  const hit = c.get(key);
  if (!hit) return undefined;
  if (hit.exp < Date.now()) {
    c.delete(key);
    return undefined;
  }
  return hit.val;
}

function cacheWrite(env, key, val) {
  if (!isHotKey(key)) return;
  const c = getCache(env);
  if (!c) return;
  if (c.size >= HOT_MAX_KEYS) {
    const firstKey = c.keys().next().value;
    if (firstKey !== undefined) c.delete(firstKey);
  }
  c.set(key, { val, exp: Date.now() + HOT_TTL_MS });
}

function cacheEvict(env, key) {
  const c = getCache(env);
  if (c) c.delete(key);
}

export function clearHotCache(env) {
  const c = getCache(env);
  if (c) c.clear();
}

function hasD1(env) {
  return Boolean(env && env.DB && typeof env.DB.prepare === "function");
}

export async function kvGet(env, key, def = null) {
  const cached = cacheRead(env, key);
  if (cached !== undefined) return cached === null ? def : structuredCloneSafe(cached);

  const fullKey = P + key;
  if (hasD1(env)) {
    try {
      const row = await env.DB.prepare("SELECT value, expiration FROM kv_store WHERE key = ?").bind(fullKey).first();
      if (row) {
        if (row.expiration && row.expiration < Math.floor(Date.now() / 1000)) {
          env.DB.prepare("DELETE FROM kv_store WHERE key = ?").bind(fullKey).run().catch(() => {});
          cacheEvict(env, key);
          return def;
        }
        const parsed = JSON.parse(row.value);
        cacheWrite(env, key, parsed);
        return structuredCloneSafe(parsed);
      }
      // اگر هنوز در D1 نبود، از KV قدیمی می‌خوانیم و در D1 کپی می‌کنیم
      if (env.BOT_KV) {
        const raw = await env.BOT_KV.get(fullKey);
        if (raw !== null && raw !== undefined) {
          const parsed = JSON.parse(raw);
          cacheWrite(env, key, parsed);
          env.DB.prepare(
            "INSERT INTO kv_store (key, value, created_at, updated_at) VALUES (?, ?, datetime('now'), datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
          ).bind(fullKey, raw).run().catch(() => {});
          return structuredCloneSafe(parsed);
        }
      }
      return def;
    } catch {
      // Fallback
    }
  }

  // اگر D1 نبود
  try {
    const raw = await env.BOT_KV?.get(fullKey);
    if (raw === null || raw === undefined) return def;
    const parsed = JSON.parse(raw);
    cacheWrite(env, key, parsed);
    return structuredCloneSafe(parsed);
  } catch { return def; }
}

function structuredCloneSafe(val) {
  if (val === null || typeof val !== "object") return val;
  try { return structuredClone(val); } catch { return JSON.parse(JSON.stringify(val)); }
}

export async function kvPut(env, key, val, opts = {}) {
  const fullKey = P + key;
  const valStr = JSON.stringify(val);
  const exp = opts.expirationTtl ? Math.floor(Date.now() / 1000) + Number(opts.expirationTtl) : (opts.expiration ? Number(opts.expiration) : null);
  cacheWrite(env, key, val);

  if (hasD1(env)) {
    try {
      await env.DB.prepare(
        "INSERT INTO kv_store (key, value, expiration, created_at, updated_at) " +
        "VALUES (?, ?, ?, datetime('now'), datetime('now')) " +
        "ON CONFLICT(key) DO UPDATE SET value = excluded.value, expiration = excluded.expiration, updated_at = datetime('now')"
      ).bind(fullKey, valStr, exp).run();
      return;
    } catch (e) {
      // در صورت خطای ناگهانی D1، به عنوان آخرین راهکار به KV مراجعه می‌شود
      console.error("D1 kvPut error:", e);
    }
  }

  try {
    await env.BOT_KV?.put(fullKey, valStr, opts);
  } catch (err) {
    console.warn("BOT_KV put failed (likely daily limit exceeded):", err?.message);
  }
}

export async function kvDel(env, key) {
  cacheEvict(env, key);
  const fullKey = P + key;
  if (hasD1(env)) {
    try {
      await env.DB.prepare("DELETE FROM kv_store WHERE key = ?").bind(fullKey).run();
    } catch {}
  }
  try { await env.BOT_KV?.delete(fullKey); } catch {}
}

export async function kvList(env, prefix) {
  if (hasD1(env)) {
    try {
      const pfx = P + prefix + "%";
      const rows = await env.DB.prepare("SELECT key FROM kv_store WHERE key LIKE ? ORDER BY key ASC").bind(pfx).all();
      return (rows.results || []).map(r => r.key.slice(P.length));
    } catch {}
  }

  const out = [];
  let cursor;
  do {
    const res = await env.BOT_KV.list({ prefix: P + prefix, cursor });
    for (const k of res.keys) out.push(k.name.slice(P.length));
    cursor = res.list_complete ? null : res.cursor;
  } while (cursor);
  return out;
}

export async function kvListRaw(env, opts = {}) {
  const prefix = opts.prefix || "";
  const cap = Math.max(1, Number(opts.limit) || 10000);

  if (hasD1(env)) {
    try {
      const pfx = P + prefix + "%";
      const rows = await env.DB.prepare("SELECT key, expiration FROM kv_store WHERE key LIKE ? ORDER BY key ASC LIMIT ?").bind(pfx, cap).all();
      const keys = (rows.results || []).map(r => ({
        name: r.key.slice(P.length),
        expiration: r.expiration,
        metadata: null
      }));
      return { keys, list_complete: true, cursor: null };
    } catch {}
  }

  const keys = [];
  let cursor = opts.cursor;
  do {
    const pageLimit = Math.min(1000, cap - keys.length);
    if (pageLimit <= 0) break;
    const res = await env.BOT_KV.list({ prefix: P + prefix, cursor, limit: pageLimit });
    for (const k of res.keys) keys.push({ name: k.name.slice(P.length), expiration: k.expiration, metadata: k.metadata });
    cursor = res.list_complete ? null : res.cursor;
  } while (cursor && keys.length < cap);
  return { keys, list_complete: true, cursor: null };
}

export async function indexAdd(env, indexKey, id) {
  const ids = await kvGet(env, indexKey, []);
  if (!ids.includes(id)) { ids.push(id); await kvPut(env, indexKey, ids); }
  return ids;
}

export async function indexRemove(env, indexKey, id) {
  const ids = (await kvGet(env, indexKey, [])).filter(x => x !== id);
  await kvPut(env, indexKey, ids);
  return ids;
}

export async function readMany(env, keys) {
  if (!keys || !keys.length) return [];

  // چک کردن کش حافظه برای خواندن فوق‌سریع
  const resultMap = new Map();
  const missing = [];
  for (const k of keys) {
    const hit = cacheRead(env, k);
    if (hit !== undefined && hit !== null) resultMap.set(k, structuredCloneSafe(hit));
    else missing.push(k);
  }

  if (missing.length) {
    if (hasD1(env)) {
      try {
        const CH = 50;
        const now = Math.floor(Date.now() / 1000);
        for (let i = 0; i < missing.length; i += CH) {
          const slice = missing.slice(i, i + CH).map(k => P + k);
          const placeholders = slice.map(() => "?").join(",");
          const rows = await env.DB.prepare(`SELECT key, value, expiration FROM kv_store WHERE key IN (${placeholders})`).bind(...slice).all();
          for (const r of (rows.results || [])) {
            if (r.expiration && r.expiration < now) continue;
            const shortKey = r.key.slice(P.length);
            try {
              const parsed = JSON.parse(r.value);
              cacheWrite(env, shortKey, parsed);
              resultMap.set(shortKey, structuredCloneSafe(parsed));
            } catch {}
          }
        }
      } catch {}
    }

    const stillMissing = missing.filter(k => !resultMap.has(k));
    if (stillMissing.length && env?.BOT_KV) {
      const CH = 50;
      for (let i = 0; i < stillMissing.length; i += CH) {
        const chunk = stillMissing.slice(i, i + CH);
        const part = await Promise.all(chunk.map(k => kvGet(env, k, null)));
        for (let j = 0; j < chunk.length; j++) {
          if (part[j] !== null && part[j] !== undefined) resultMap.set(chunk[j], part[j]);
        }
      }
    }
  }

  const out = [];
  for (const k of keys) {
    if (resultMap.has(k)) out.push(resultMap.get(k));
  }
  return out;
}

export function newId(prefix = "") {
  const s = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  return prefix ? `${prefix}_${s}` : s;
}

export function nowIso() { return new Date().toISOString(); }
