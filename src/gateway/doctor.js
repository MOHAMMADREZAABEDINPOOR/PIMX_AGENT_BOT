import { pxText, pxTemplate } from '../i18n/server.js';
// ─────────────────────────────────────────────
// 🩺 API Doctor v2 — عیبیابی هوشمند و واقعی پروایدر
// سازگار با انواع پروکسی‌ها، APIهای غیررسمی، مدل‌های reasoning، و سایت‌های بدون /models
// ─────────────────────────────────────────────
import { httpJson, errorMessage } from "./client.js";
import { normalizeBaseUrl, authHeaders, buildUrl } from "./providers.js";

const NON_CHAT_MODEL_RE = /(embed|embedding|whisper|tts|text-to-speech|dall-e|imagen|midjourney|flux|sdxl|stable-diffusion|moderation|rerank|bge-|e5-|audio-only|transcribe|speech|realtime-audio)/i;

function step(name, ok, detail = "", extra = {}) {
  return { name, ok, detail: String(detail || "").slice(0, 300), ...extra };
}

function isLikelyChatModel(id) {
  const s = String(id || "").trim();
  if (!s) return false;
  return !NON_CHAT_MODEL_RE.test(s);
}

function extractModels(json) {
  if (!json) return [];
  const arr = Array.isArray(json)
    ? json
    : (json.data || json.models || json.model_list || json.result || json.available_models || []);
  if (!Array.isArray(arr)) return [];
  return arr
    .map(m => {
      if (typeof m === "string") return m;
      const raw = m?.id || m?.name || m?.model || "";
      return String(raw).replace(/^models\//i, "");
    })
    .filter(Boolean);
}

function pickChatCandidates(explicitModel, candidateModels, discoveredModels, format) {
  const seen = new Set();
  const out = [];
  const add = m => {
    const id = String(m || "").trim().replace(/^models\//i, "");
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push(id);
  };

  if (explicitModel) add(explicitModel);

  // ۱) مدل‌های ثبت‌شده کاربر (اول مدل‌های چت)
  const reg = Array.isArray(candidateModels) ? candidateModels : [];
  for (const m of reg) if (isLikelyChatModel(m)) add(m);

  // ۲) مدل‌های کشف‌شده از /models (اول مدل‌های چت سریع و استاندارد)
  const disc = Array.isArray(discoveredModels) ? discoveredModels : [];
  const preferredChat = disc.filter(m => isLikelyChatModel(m) && /(mini|flash|nano|haiku|turbo|chat|instruct|sonnet|gpt-4|llama|deepseek|qwen|mistral|gemini|claude)/i.test(m));
  for (const m of preferredChat) add(m);
  for (const m of disc) if (isLikelyChatModel(m)) add(m);

  // ۳) فالبک‌های استاندارد متناسب با فرمت (فقط اگر هیچ مدلی پیدا نشد)
  if (!out.length) {
    if (format === "gemini") {
      add("gemini-2.0-flash");
      add("gemini-1.5-flash");
    } else if (format === "anthropic") {
      add("claude-3-5-haiku-latest");
      add("claude-3-5-sonnet-latest");
    } else {
      add("gpt-4o-mini");
      add("gpt-3.5-turbo");
    }
  }
  return out.slice(0, 4);
}

function makeChatBody(format, modelId, { useMaxCompletionTokens = false, stream = false } = {}) {
  if (format === "gemini") {
    return {
      contents: [{ role: "user", parts: [{ text: "Reply with OK" }] }],
      generationConfig: { maxOutputTokens: 32, temperature: 0.1 }
    };
  }
  if (format === "anthropic") {
    const isThinking = /thinking/i.test(modelId);
    const body = {
      model: modelId,
      max_tokens: isThinking ? 1024 : 32,
      messages: [{ role: "user", content: "Reply with OK" }]
    };
    if (stream) body.stream = true;
    return body;
  }
  const body = {
    model: modelId,
    messages: [{ role: "user", content: "Reply with OK" }]
  };
  if (useMaxCompletionTokens || /^(o1|o3|o4)\b/i.test(modelId)) {
    body.max_completion_tokens = 32;
  } else {
    body.max_tokens = 32;
  }
  if (stream) body.stream = true;
  return body;
}

function extractChatText(format, json) {
  if (!json) return "";
  if (format === "gemini") {
    return (json?.candidates?.[0]?.content?.parts || []).map(p => p.text || "").join("").trim();
  }
  if (format === "anthropic") {
    const blocks = json?.content || [];
    return blocks.map(b => b.text || b.thinking || "").join("").trim() || String(json?.completion || "").trim();
  }
  const msg = json?.choices?.[0]?.message || {};
  if (typeof msg.content === "string" && msg.content.trim()) return msg.content.trim();
  if (typeof msg.reasoning_content === "string" && msg.reasoning_content.trim()) return msg.reasoning_content.trim();
  if (typeof json?.choices?.[0]?.text === "string" && json.choices[0].text.trim()) return json.choices[0].text.trim();
  if (typeof json?.output_text === "string" && json.output_text.trim()) return json.output_text.trim();
  return "";
}

export async function diagnose({
  baseUrl,
  apiKey = "",
  format = "openai",
  auth = "bearer",
  authHeader = "x-api-key",
  authQuery = "key",
  headers = {},
  org = "",
  model = "",
  candidateModels = []
}) {
  const steps = [];
  let normalized = "";
  const fmt = format === "claude" ? "anthropic" : (format || "openai");

  try {
    normalized = normalizeBaseUrl(baseUrl);
    steps.push(step("URL", true, normalized));
  } catch (e) {
    steps.push(step("URL", false, e.message));
    return finish(steps, normalized, null);
  }

  const u = new URL(normalized);
  steps.push(step("TLS", u.protocol === "https:", u.protocol === "https:" ? pxText("گواهی HTTPS فعال") : pxText("پروتکل https نیست — کلید روی http لو می‌رود")));

  const fakeProvider = {
    baseUrl: normalized,
    format: fmt,
    auth: auth || (fmt === "anthropic" ? "header" : fmt === "gemini" ? "query" : "bearer"),
    authHeader: authHeader || (fmt === "anthropic" ? "x-api-key" : "Authorization"),
    authQuery: authQuery || "key",
    headers: headers || {},
    org: org || ""
  };

  const reqHeaders = authHeaders(fakeProvider, apiKey);
  const urlFor = p => buildUrl(fakeProvider, p, apiKey);

  // ۱) بررسی /models (چند مسیر رایج — اگر سایت /models نداشت، تست را متوقف نمی‌کنیم!)
  const modelPaths = fmt === "gemini"
    ? ["/models"]
    : (normalized.endsWith("/v1") ? ["/models", "/models/list"] : ["/models", "/v1/models", "/models/list"]);

  let modelsOk = false;
  let discovered = 0;
  let discoveredIds = [];
  let mr = null;
  let modelsPathUsed = "/models";

  for (const p of modelPaths) {
    const r = await httpJson(urlFor(p), { headers: reqHeaders, timeout: 10000 });
    mr = r;
    if (r.ok && r.json) {
      const ids = extractModels(r.json);
      if (ids.length > 0) {
        modelsOk = true;
        discovered = ids.length;
        discoveredIds = ids;
        modelsPathUsed = p;
        break;
      }
    }
    // اگر خطای شبکه بود (status 0)، مسیر بعدی را فقط یک بار دیگر امتحان نکن
    if (r.status === 0) break;
  }

  if (modelsOk) {
    steps.push(step("/models", true, pxTemplate`${discovered} مدل (${modelsPathUsed})`, { status: mr.status, ms: mr.ms }));
  } else {
    // بسیاری از پروکسی‌های third-party اندپوینت /models ندارند اما چت عالی کار می‌کند → optional
    steps.push(step("/models", false, errorMessage(mr || { error: "empty" }), {
      status: mr?.status || 0,
      ms: mr?.ms || 0,
      optional: true
    }));
  }

  // ۲) بررسی واقعی Chat Endpoint با انتخاب هوشمند مدل چت و تلاش روی چند کاندیدا
  const candidates = pickChatCandidates(model, candidateModels, discoveredIds, fmt);
  let chatOk = false;
  let testedModel = candidates[0] || "";
  let cr = null;
  let chatPathUsed = fmt === "anthropic" ? "/messages" : "/chat/completions";

  const openAiChatPaths = normalized.endsWith("/v1") ? ["/chat/completions"] : ["/chat/completions", "/v1/chat/completions"];

  for (const cand of candidates) {
    testedModel = cand;
    const pathsToTry = fmt === "gemini"
      ? [`/models/${encodeURIComponent(cand)}:generateContent`]
      : fmt === "anthropic"
        ? (normalized.endsWith("/v1") ? ["/messages"] : ["/messages", "/v1/messages"])
        : openAiChatPaths;

    for (const cPath of pathsToTry) {
      chatPathUsed = cPath;
      let body = makeChatBody(fmt, cand, { useMaxCompletionTokens: false });
      let res = await httpJson(urlFor(cPath), { method: "POST", headers: reqHeaders, body, timeout: 22000 });

      // اگر API گفت به جای max_tokens از max_completion_tokens استفاده کن → خودکار retry کن
      if (!res.ok && res.status === 400 && /max_completion_tokens/i.test(res.text || "")) {
        body = makeChatBody(fmt, cand, { useMaxCompletionTokens: true });
        res = await httpJson(urlFor(cPath), { method: "POST", headers: reqHeaders, body, timeout: 22000 });
      }

      cr = res;
      if (res.ok && (res.json || (res.text && res.text.trim()))) {
        const replyText = extractChatText(fmt, res.json);
        if (replyText || res.json?.choices || res.json?.candidates || res.json?.content) {
          chatOk = true;
          break;
        }
      }

      // اگر خطای احراز هویت (401/403) یا شبکه (0) بود ادامه نده
      if (res.status === 401 || res.status === 403 || res.status === 0) break;
      // اگر 404 روی مسیر بود مسیر بعدی را تست کن؛ در غیر این صورت برو سراغ مدل بعدی
      if (res.status !== 404) break;
    }

    if (chatOk) break;
    if (cr && (cr.status === 401 || cr.status === 403 || cr.status === 0)) break;
  }

  // ثبت نتیجه شبکه/DNS و احراز هویت بر اساس مجموع /models و Chat
  const anyNetworkSuccess = (mr && mr.status > 0) || (cr && cr.status > 0);
  if (!anyNetworkSuccess) {
    steps.push(step("DNS/Network", false, cr?.error || mr?.error || pxText("دسترسی به سرور ناموفق بود")));
    return finish(steps, normalized, {
      format: fmt, discovered, modelSample: discoveredIds.slice(0, 8), chatOk: false, streamOk: null,
      testedModel, compatible: false, suggestedFormat: fmt
    });
  }

  if (chatOk) {
    steps.push(step("Authentication", true, pxText("کلید و احراز هویت معتبر است")));
  } else if (cr?.status === 401 || cr?.status === 403) {
    steps.push(step("Authentication", false, pxTemplate`HTTP ${cr.status} — کلید یا روش احراز هویت نادرست است`));
  } else if (cr?.status === 429) {
    steps.push(step("Authentication", true, pxText("کلید پذیرفته شد ولی محدودیت نرخ (429) فعال است")));
  } else if (modelsOk) {
    steps.push(step("Authentication", true, pxText("کلید در /models پذیرفته شد")));
  }

  steps.push(step("Chat endpoint", chatOk, chatOk ? pxTemplate`سالم · مدل: ${testedModel}` : `${testedModel}: ${errorMessage(cr || { error: "failed" })}`, {
    status: cr?.status || 0,
    ms: cr?.ms || 0
  }));

  // ۳) بررسی Streaming (اختیاری — اگر چت معمولی کار کرد، نبود استریم نباید پروایدر را fail کند)
  let streamOk = null;
  if (chatOk) {
    const streamPath = fmt === "gemini"
      ? `/models/${encodeURIComponent(testedModel)}:streamGenerateContent?alt=sse`
      : chatPathUsed;
    const sr = await probeStream(urlFor(streamPath), reqHeaders, fmt, testedModel);
    streamOk = sr.ok;
    steps.push(step("Streaming", sr.ok, sr.detail, { ms: sr.ms, optional: true }));
  }

  // ۴) هدرهای Rate limit
  const hdrs = cr?.headers || mr?.headers;
  const rl = ["x-ratelimit-remaining-requests", "x-ratelimit-remaining", "ratelimit-remaining", "retry-after"]
    .map(h => [h, hdrs?.get?.(h)]).filter(([, v]) => v);
  if (rl.length) steps.push(step("Rate limit", true, rl.map(([k, v]) => `${k}=${v}`).join(", "), { optional: true }));

  const suggestedFormat = guessFormat(mr?.json, cr?.json, fmt);
  const compatible = chatOk || modelsOk;

  return finish(steps, normalized, {
    format: fmt,
    discovered,
    modelSample: discoveredIds.slice(0, 8),
    testedModel,
    chatOk,
    streamOk,
    compatible,
    suggestedFormat
  });
}

async function probeStream(url, headers, format, model) {
  const ctrl = new AbortController();
  const killer = setTimeout(() => ctrl.abort(), 12000);
  const t0 = Date.now();
  try {
    const body = makeChatBody(format, model, { stream: true });
    const res = await fetch(url, {
      method: "POST",
      headers: { ...headers, Accept: "text/event-stream" },
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    if (!res.ok) return { ok: false, detail: `HTTP ${res.status}`, ms: Date.now() - t0 };
    if (!res.body) return { ok: false, detail: pxText("بدنه استریم خالی بود"), ms: Date.now() - t0 };

    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let seen = "";
    let chunks = 0;
    // تا ۵ چانک بخوان تا اگر پروکسی اول کامنت یا keep-alive فرستاد، رد نشود
    while (chunks < 5) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks++;
      seen += dec.decode(value, { stream: true });
      if (seen.includes("data:") || seen.includes('"delta"') || seen.includes('"candidates"')) break;
    }
    try { await reader.cancel(); } catch {}
    const hasSSE = seen.includes("data:") || seen.includes('"delta"') || seen.includes('"candidates"');
    return {
      ok: hasSSE,
      detail: hasSSE ? pxText("SSE پشتیبانی می‌شود") : pxText("پاسخ غیراستریم برگشت"),
      ms: Date.now() - t0
    };
  } catch (e) {
    return { ok: false, detail: e.name === "AbortError" ? "timeout" : String(e.message || e), ms: Date.now() - t0 };
  } finally { clearTimeout(killer); }
}

function guessFormat(modelsJson, chatJson, current) {
  if (chatJson?.choices) return "openai";
  if (chatJson?.candidates) return "gemini";
  if (chatJson?.content && Array.isArray(chatJson.content)) return "anthropic";
  if (modelsJson?.data) return "openai";
  return current;
}

function finish(steps, baseUrl, info) {
  // فقط مراحل غیر‌اختیاری (URL, TLS, DNS/Network, Authentication, Chat endpoint) تعیین‌کننده ok هستند
  const criticalFailed = steps.filter(s => !s.ok && !s.optional);
  const optionalFailed = steps.filter(s => !s.ok && s.optional);
  const isOk = Boolean(info?.chatOk) || (criticalFailed.length === 0 && steps.length > 0);

  let summary;
  if (isOk && optionalFailed.length === 0) {
    summary = pxText("همه بررسی‌ها موفق · آماده استفاده");
  } else if (isOk) {
    summary = pxTemplate`سالم و آماده استفاده (${optionalFailed.length} مورد اختیاری در دسترس نیست)`;
  } else {
    summary = pxTemplate`${criticalFailed.length} بررسی حیاتی ناموفق`;
  }

  return {
    baseUrl,
    steps,
    info,
    ok: isOk,
    summary,
    diagnosis: diagnosisFor(steps, info, isOk)
  };
}

function diagnosisFor(steps, info, isOk) {
  const find = n => steps.find(s => s.name === n);
  const models = find("/models"), chat = find("Chat endpoint"), authS = find("Authentication"), url = find("URL");
  if (url && !url.ok) return { cause: pxText("Base URL نامعتبر"), fix: pxText("آدرس کامل مثل https://api.example.com/v1 را وارد کنید") };
  if (find("DNS/Network") && !find("DNS/Network").ok) return { cause: pxText("دامنه قابل دسترسی نیست"), fix: pxText("املای دامنه و در دسترس بودن سرویس را بررسی کنید") };
  if (authS && !authS.ok) return { cause: pxText("احراز هویت رد شد"), fix: pxText("کلید را بررسی کنید یا روش احراز هویت را به Authorization: Bearer تغییر دهید") };
  if (isOk && models && !models.ok && chat?.ok) return { cause: null, fix: pxText("چت کاملاً سالم است! این سرویس فقط لیست /models ندارد، پس مدل‌ها را دستی اضافه کنید.") };
  if (chat && !chat.ok && models?.ok) {
    if (chat.status === 404) return { cause: pxText("مدل تست در این سرویس یافت نشد"), fix: pxText("یک شناسه مدل معتبر از لیست کشف‌شده انتخاب کنید") };
    if (chat.status === 401 || chat.status === 403) return { cause: pxText("کلید مجوز چت ندارد"), fix: pxText("دسترسی/اعتبار کلید را بررسی کنید") };
    if (chat.status === 429) return { cause: pxText("محدودیت نرخ (429)"), fix: pxText("کمی بعد تلاش کنید یا کلیدهای بیشتری اضافه کنید") };
    return { cause: pxText("خطای endpoint چت"), fix: chat.detail };
  }
  if (info?.suggestedFormat && info.suggestedFormat !== info.format) {
    return { cause: pxText("فرمت API مطابق تنظیم نیست"), fix: pxTemplate`فرمت را روی ${info.suggestedFormat} بگذارید` };
  }
  if (isOk) return { cause: null, fix: pxText("پروایدر کاملاً سالم و آماده استفاده است") };
  return { cause: pxText("بررسی ناموفق"), fix: pxText("جزئیات هر مرحله را بررسی کنید") };
}
