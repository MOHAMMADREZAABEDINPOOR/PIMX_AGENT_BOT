// ─────────────────────────────────────────────
// 🧩 Platform Context — dependency injection
// index.js تابعهای موجود (تلگرام، مدل، جستجو) را اینجا تزریق میکند
// تا ماژولهای جدید بدون تکرار پیادهسازی از آنها استفاده کنند.
// ─────────────────────────────────────────────

export const ctx = {
  env: null,
  adminId: 0,
  execCtx: null,
  tg: {},
  ai: {},
  util: {}
};

export function initPlatform(deps) {
  if (deps.env !== undefined) ctx.env = deps.env;
  if (deps.adminId !== undefined) ctx.adminId = deps.adminId;
  if (deps.execCtx !== undefined) ctx.execCtx = deps.execCtx;
  if (deps.tg) Object.assign(ctx.tg, deps.tg);
  if (deps.ai) Object.assign(ctx.ai, deps.ai);
  if (deps.util) Object.assign(ctx.util, deps.util);
  return ctx;
}

export function runInBackground(promise) {
  const safe = Promise.resolve(promise).catch(() => {});
  if (ctx.execCtx && typeof ctx.execCtx.waitUntil === "function") {
    try {
      ctx.execCtx.waitUntil(safe);
      return;
    } catch {}
  }
  return safe;
}

export function env() {
  if (!ctx.env) throw new Error("platform not initialized");
  return ctx.env;
}

export function isAdmin(userId) {
  return Number(userId) === Number(ctx.adminId);
}
