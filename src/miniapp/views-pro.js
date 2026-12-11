// ─────────────────────────────────────────────
// 🚀 PIMXAGENT Pro Views — 6 بخش جدید و تعاملی مینی‌اپ
// 1) مرکز فرمان ایجنتیک (agentic)
// 2) آرنای مقایسه زنده مدل‌ها (arena)
// 3) تست سرعت زنده با نمودار میله‌ای (speedtest)
// 4) استودیو تحقیق عمیق با منابع (research)
// 5) استودیو تقویت هوشمند پرامپت (enhancer)
// 6) استودیو کد، JSON و بازرس URL/API (codelab)
// ─────────────────────────────────────────────
export const VIEWS_PRO = String.raw`
S.pro = S.pro || {
  agentic: { agentId: "auto", goal: "", modelId: "", running: false, last: null },
  arena: { prompt: "", count: 3, running: false, last: null },
  speedtest: { running: false, last: null },
  research: { topic: "", running: false, last: null },
  enhancer: { prompt: "", style: "pro", running: false, last: null },
  codelab: { tab: "code", code: "", mode: "review", json: "", path: "", url: "", running: false, last: null }
};

function proCopy(text) {
  try {
    navigator.clipboard.writeText(String(text || ""));
    toast(pxText("کپی شد ✓"), "ok");
  } catch (e) {
    toast(pxText("کپی ممکن نشد"), "err");
  }
}
window.proCopy = proCopy;

function proUseModelInChat(modelId, name) {
  S.chat.modelId = modelId || "";
  try {
    if (modelId) localStorage.setItem("pimx_chat_model", modelId);
    else localStorage.removeItem("pimx_chat_model");
  } catch (e) {}
  toast(pxText("مدل فعال چت: ") + (name || modelId), "ok");
  go("chat");
}
window.proUseModelInChat = proUseModelInChat;

function proSendToChat(text) {
  go("chat");
  setTimeout(function () {
    const ta = document.getElementById("cinput");
    if (ta) { ta.value = text; ta.focus(); }
  }, 180);
}
window.proSendToChat = proSendToChat;

/* ═══════════ 1) AGENTIC COMMAND CENTER ═══════════ */
async function viewProAgentic() {
  const models = await usableModels().catch(function () { return []; });
  const st = S.pro.agentic;
  const presets = [
    ["auto", "⚡", pxText("خودکار (هوشمند)")],
    ["builtin:deep_research", "🔬", pxText("تحقیق عمیق")],
    ["builtin:architect", "🏗", pxText("معمار کد")],
    ["builtin:devops", "🛠", pxText("DevOps و API")],
    ["builtin:security", "🛡", pxText("امنیت")],
    ["builtin:factcheck", "🔎", pxText("راستی‌آزمایی")],
    ["builtin:tutor", "🎓", pxText("آموزگار")],
    ["builtin:master", "👑", pxText("مستر ایجنت")]
  ];

  const modelOpts = '<option value="">' + pxText("🤖 انتخاب هوشمند (Auto)") + '</option>' +
    models.map(function (m) {
      return '<option value="' + h(m.id) + '"' + (st.modelId === m.id ? " selected" : "") + '>' + h(m.name || m.apiModelId) + ' · ' + h(m.provider || '') + '</option>';
    }).join("");

  let resultHtml = "";
  if (st.running) {
    resultHtml = '<div class="pro-panel">' + loading(pxText("⚡ ایجنت در حال برنامه‌ریزی و اجرای موازی ابزارهاست…")) + '</div>';
  } else if (st.last) {
    const r = st.last;
    const sources = (r.sources || []).length
      ? '<div class="pro-sources">' + r.sources.slice(0, 8).map(function (s, idx) {
          return '<a class="pro-source-chip" href="' + h(s.uri) + '" target="_blank" rel="noopener"><span>[' + (idx + 1) + ']</span><span class="trunc">' + h(short(s.title || s.uri, 34)) + '</span></a>';
        }).join("") + '</div>'
      : "";
    const steps = (r.steps || []).length
      ? '<div class="steps mt12">' + r.steps.map(function (sp) {
          const cls = sp.status === "done" ? "done" : sp.status === "fail" ? "fail" : "run";
          return '<div class="step ' + cls + '"><i class="step-i">' + (sp.status === "done" ? "✓" : sp.status === "fail" ? "✕" : "•") + '</i><div class="sp"><div class="step-t">' + h(sp.label) + '</div>' + (sp.detail ? '<div class="step-d">' + h(short(sp.detail, 120)) + '</div>' : '') + '</div></div>';
        }).join("") + '</div>'
      : "";
    resultHtml = '<div class="pro-panel">' +
      '<div class="pro-panel-h"><h3>' + pxText("✨ خروجی ایجنت") + '</h3><div class="row gap4">' +
      (r.model ? bdg(tail(r.displayName || r.model), "mono") : "") +
      bdg(ms(r.latency || 0), "ok") +
      bdg(n((r.toolCalls || []).length) + pxText(" ابزار"), "acc") +
      '<button class="btn sm gho" onclick="proCopy(S.pro.agentic.last.answer || S.pro.agentic.last.text)">📋</button></div></div>' +
      '<div class="pro-result-box">' + md(r.answer || r.text || "") + '</div>' +
      sources + steps + '</div>';
  }

  return '<div class="pro-view">' +
    '<div class="pro-panel">' +
    '<div class="pro-panel-h"><div><h3>' + pxText("⚡ مرکز فرمان ایجنتیک") + '</h3><div class="tiny">' + pxText("برنامه‌ریزی خودکار + اجرای موازی ابزارها + پاسخ مستند") + '</div></div>' +
    '<select id="proAgModel" class="pro-select" onchange="S.pro.agentic.modelId=this.value">' + modelOpts + '</select></div>' +
    '<div class="pro-mode-pills mb12">' + presets.map(function (p) {
      return '<button type="button" class="pro-pill' + (st.agentId === p[0] ? ' on' : '') + '" onclick="S.pro.agentic.agentId=\'' + p[0] + '\';render()">' + p[1] + ' ' + p[2] + '</button>';
    }).join("") + '</div>' +
    '<textarea id="proAgGoal" class="pro-textarea" placeholder="' + pxText("هدفت را دقیق بنویس… مثلاً: جدیدترین مدل‌های اوپن‌سورس 2026 را مقایسه کن و بهترینش برای کدنویسی را بگو") + '">' + h(st.goal || "") + '</textarea>' +
    '<div class="row mt12 gap8"><div class="sp tiny">' + pxText("ابزارهای مستقل به صورت همزمان اجرا می‌شوند تا سرعت چند برابر شود.") + '</div>' +
    '<button type="button" class="pro-send" onclick="proRunAgentic()">' + (st.running ? pxText("⏳ در حال اجرا…") : pxText("⚡ اجرای ایجنت")) + '</button></div></div>' +
    resultHtml + '</div>';
}
window.proRunAgentic = async function () {
  const st = S.pro.agentic;
  if (st.running) return;
  const el = document.getElementById("proAgGoal");
  st.goal = (el ? el.value : st.goal || "").trim();
  if (!st.goal) { toast(pxText("ابتدا هدف را بنویس"), "warn"); return; }
  st.running = true; st.last = null; render();
  try {
    if (st.agentId === "auto") {
      st.last = await api("/chat/agentic", { body: { prompt: st.goal, modelId: st.modelId || undefined, save: true }, long: true, timeout: 180000 });
    } else {
      st.last = await api("/agents/" + encodeURIComponent(st.agentId) + "/run", { body: { goal: st.goal, modelId: st.modelId || undefined }, long: true, timeout: 180000 });
    }
    haptic("notification", "success");
  } catch (e) {
    toast(e.message, "err");
  } finally {
    st.running = false; render();
  }
};

/* ═══════════ 2) LIVE MODEL ARENA ═══════════ */
async function viewProArena() {
  const st = S.pro.arena;
  let body = "";
  if (st.running) {
    body = '<div class="pro-panel">' + loading(pxText("⚔️ در حال ارسال همزمان پرامپت به مدل‌ها و اندازه‌گیری سرعت…")) + '</div>';
  } else if (st.last && (st.last.results || []).length) {
    body = '<div class="pro-arena-grid">' + st.last.results.map(function (item, idx) {
      const medal = item.ok ? (idx === 0 ? "🥇" : idx === 1 ? "🥈" : "🥉") : "❌";
      return '<article class="pro-arena-card' + (idx === 0 && item.ok ? ' is-winner' : '') + '">' +
        '<div class="pro-arena-head"><div class="sp" style="min-width:0"><div class="trunc" style="font-weight:800">' + medal + ' ' + h(item.displayName || item.model) + '</div>' +
        '<div class="tny">' + h(item.provider || "") + (item.tokens ? ' · ' + n(item.tokens) + ' tok' : '') + '</div></div>' +
        '<div class="row gap4">' + bdg(ms(item.latency || 0), item.ok ? (idx === 0 ? "ok" : "acc") : "err") +
        (item.ok ? '<button class="btn sm gho" onclick="proUseModelInChat(' + qs(item.modelId) + ',' + qs(item.displayName || item.model) + ')" title="' + pxText("استفاده در چت") + '">💬</button>' : '') +
        '</div></div>' +
        '<div class="pro-arena-body">' + (item.ok ? md(item.text || "") : '<div class="tiny" style="color:var(--bad)">' + h(item.error || "Error") + '</div>') + '</div></article>';
    }).join("") + '</div>';
  }

  return '<div class="pro-view">' +
    '<div class="pro-panel">' +
    '<div class="pro-panel-h"><div><h3>' + pxText("⚔️ آرنای مقایسه زنده") + '</h3><div class="tiny">' + pxText("یک سوال را همزمان به ۲ یا ۳ مدل بفرست و سرعت و کیفیت را کنار هم ببین") + '</div></div>' +
    '<div class="pro-mode-pills">' + [2, 3].map(function (c) {
      return '<button type="button" class="pro-pill' + (st.count === c ? ' on' : '') + '" onclick="S.pro.arena.count=' + c + ';render()">' + c + pxText(" مدل") + '</button>';
    }).join("") + '</div></div>' +
    '<textarea id="proArenaPrompt" class="pro-textarea" placeholder="' + pxText("سوال یا چالش مقایسه را بنویس… مثلاً: یک تابع سریع در جاوااسکریپت برای debounce بنویس و توضیح بده") + '">' + h(st.prompt || "") + '</textarea>' +
    '<div class="row mt12 gap8"><div class="sp tiny">' + pxText("مدل‌ها به صورت موازی اجرا شده و بر اساس سرعت و دقت رتبه‌بندی می‌شوند.") + '</div>' +
    '<button type="button" class="pro-send" onclick="proRunArena()">' + (st.running ? pxText("⏳ در حال رقابت…") : pxText("⚔️ شروع رقابت")) + '</button></div></div>' +
    body + '</div>';
}
window.proRunArena = async function () {
  const st = S.pro.arena;
  if (st.running) return;
  const el = document.getElementById("proArenaPrompt");
  st.prompt = (el ? el.value : st.prompt || "").trim();
  if (!st.prompt) { toast(pxText("پرامپت مقایسه را بنویس"), "warn"); return; }
  st.running = true; st.last = null; render();
  try {
    st.last = await api("/arena", { body: { prompt: st.prompt, count: st.count }, long: true, timeout: 120000 });
    haptic("notification", "success");
  } catch (e) {
    toast(e.message, "err");
  } finally {
    st.running = false; render();
  }
};

/* ═══════════ 3) LIVE SPEEDTEST LAB ═══════════ */
async function viewProSpeedtest() {
  const st = S.pro.speedtest;
  let body = "";
  if (st.running) {
    body = '<div class="pro-panel">' + loading(pxText("🚀 در حال پینگ موازی مدل‌های فعال…")) + '</div>';
  } else if (st.last) {
    const r = st.last;
    const maxLat = Math.max.apply(null, [1000].concat((r.results || []).map(function (x) { return x.latency || 0; })));
    const rows = (r.results || []).map(function (x, i) {
      const pct = x.ok ? Math.max(8, Math.min(100, Math.round(((x.latency || 100) / maxLat) * 100))) : 100;
      const tier = !x.ok ? "slow" : x.latency < 1200 ? "fast" : x.latency < 3000 ? "mid" : "slow";
      return '<div class="pro-speed-row">' +
        '<div class="row gap8"><div class="sp" style="min-width:0"><strong class="trunc" style="display:block">' + (x.ok ? (i === 0 ? "🏆 " : "🟢 ") : "🔴 ") + h(x.name || x.apiModelId) + '</strong><span class="tny">' + h(x.provider || "") + (x.error ? " · " + h(short(x.error, 48)) : "") + '</span></div>' +
        (x.ok ? bdg(ms(x.latency), tier === "fast" ? "ok" : tier === "mid" ? "warn" : "err") : bdg("fail", "err")) +
        (x.ok ? '<button class="btn sm pri" onclick="proUseModelInChat(' + qs(x.modelId) + ',' + qs(x.name || x.apiModelId) + ')">' + pxText("انتخاب") + '</button>' : '') +
        '</div><div class="pro-speed-bar-bg"><div class="pro-speed-bar ' + tier + '" style="width:' + pct + '%"></div></div></div>';
    }).join("");
    body = '<div class="pro-panel">' +
      (r.fastest ? '<div class="mb12">' + note(pxText("🏆 سریع‌ترین مدل الان: <b>") + h(r.fastest.name) + '</b> (' + ms(r.fastest.latency) + ')', "") + '</div>' : '') +
      (rows || '<div class="tiny">' + pxText("مدل فعالی پیدا نشد.") + '</div>') + '</div>';
  } else {
    body = '<div class="pro-panel" style="text-align:center;padding:28px 16px"><div style="font-size:38px;margin-bottom:8px">🚀</div><strong>' + pxText("آماده تست سرعت زنده") + '</strong><p class="tiny mt4">' + pxText("با یک کلیک تاخیر واقعی همه مدل‌های فعال را همزمان اندازه بگیر و سریع‌ترینش را برای چت انتخاب کن.") + '</p></div>';
  }

  return '<div class="pro-view">' +
    '<div class="pro-panel"><div class="pro-panel-h"><div><h3>' + pxText("🚀 تست سرعت زنده مدل‌ها") + '</h3><div class="tiny">' + pxText("سنجش موازی پینگ واقعی و زمان اولین پاسخ") + '</div></div>' +
    '<button type="button" class="pro-send" onclick="proRunSpeedtest()">' + (st.running ? pxText("⏳ در حال پینگ…") : pxText("🚀 شروع تست سرعت")) + '</button></div></div>' +
    body + '</div>';
}
window.proRunSpeedtest = async function () {
  const st = S.pro.speedtest;
  if (st.running) return;
  st.running = true; render();
  try {
    st.last = await api("/speedtest", { body: { limit: 8 }, long: true, timeout: 60000 });
    haptic("notification", "success");
  } catch (e) {
    toast(e.message, "err");
  } finally {
    st.running = false; render();
  }
};

/* ═══════════ 4) DEEP RESEARCH STUDIO ═══════════ */
async function viewProResearch() {
  const st = S.pro.research;
  let resHtml = "";
  if (st.running) {
    resHtml = '<div class="pro-panel">' + loading(pxText("🔬 در حال جستجوی موازی وب، بررسی منابع و تدوین گزارش مستند…")) + '</div>';
  } else if (st.last) {
    const r = st.last;
    const sources = (r.sources || []).length
      ? '<h4 class="mt12 mb8">' + pxText("🔗 منابع معتبر") + '</h4><div class="pro-sources">' + r.sources.map(function (s, i) {
          return '<a class="pro-source-chip" href="' + h(s.uri) + '" target="_blank" rel="noopener"><span>[' + (i + 1) + ']</span><span class="trunc">' + h(short(s.title || s.uri, 38)) + '</span></a>';
        }).join("") + '</div>'
      : "";
    resHtml = '<div class="pro-panel">' +
      '<div class="pro-panel-h"><h3>' + pxText("📄 گزارش تحقیق عمیق") + '</h3><div class="row gap4">' +
      bdg(ms(r.latency || 0), "ok") +
      '<button class="btn sm gho" onclick="proCopy(S.pro.research.last.answer)">📋 کپی</button></div></div>' +
      '<div class="pro-result-box">' + md(r.answer || "") + '</div>' + sources + '</div>';
  }

  return '<div class="pro-view">' +
    '<div class="pro-panel">' +
    '<div class="pro-panel-h"><div><h3>' + pxText("🔬 استودیو تحقیق عمیق") + '</h3><div class="tiny">' + pxText("جستجوی چندگانه موازی + خواندن صفحات + جمع‌بندی مستند با لینک منبع") + '</div></div></div>' +
    '<textarea id="proResTopic" class="pro-textarea" placeholder="' + pxText("موضوع تحقیق را بنویس… مثلاً: وضعیت فعلی Cloudflare Workers AI و مقایسه هزینه با سایر سرویس‌ها") + '">' + h(st.topic || "") + '</textarea>' +
    '<div class="row mt12 gap8"><div class="sp tiny">' + pxText("خروجی شامل خلاصه مدیریتی، نکات کلیدی و لینک منابع زنده است.") + '</div>' +
    '<button type="button" class="pro-send" onclick="proRunResearch()">' + (st.running ? pxText("⏳ در حال تحقیق…") : pxText("🔬 شروع تحقیق")) + '</button></div></div>' +
    resHtml + '</div>';
}
window.proRunResearch = async function () {
  const st = S.pro.research;
  if (st.running) return;
  const el = document.getElementById("proResTopic");
  st.topic = (el ? el.value : st.topic || "").trim();
  if (!st.topic) { toast(pxText("موضوع تحقیق را بنویس"), "warn"); return; }
  st.running = true; st.last = null; render();
  try {
    st.last = await api("/agents/builtin%3Adeep_research/run", { body: { goal: st.topic }, long: true, timeout: 180000 });
    haptic("notification", "success");
  } catch (e) {
    toast(e.message, "err");
  } finally {
    st.running = false; render();
  }
};

/* ═══════════ 5) PROMPT ENHANCER PRO ═══════════ */
async function viewProEnhancer() {
  const st = S.pro.enhancer;
  const styles = [
    ["pro", "✨ حرفه‌ای"],
    ["coding", "💻 کدنویسی"],
    ["research", "🔬 تحقیقاتی"],
    ["creative", "🎨 خلاقانه"],
    ["business", "📊 کسب‌وکار"]
  ];
  let outHtml = "";
  if (st.running) {
    outHtml = '<div class="pro-panel">' + loading(pxText("✨ در حال مهندسی و بهینه‌سازی پرامپت…")) + '</div>';
  } else if (st.last) {
    outHtml = '<div class="pro-panel">' +
      '<div class="pro-panel-h"><h3>' + pxText("✨ پرامپت بهینه‌شده") + '</h3><div class="row gap4">' +
      '<button class="btn sm gho" onclick="proCopy(S.pro.enhancer.last.enhanced)">📋 کپی</button>' +
      '<button class="btn sm pri" onclick="proSendToChat(S.pro.enhancer.last.enhanced)">💬 ارسال به چت</button></div></div>' +
      '<div class="pro-result-box" style="white-space:pre-wrap">' + h(st.last.enhanced || "") + '</div></div>';
  }

  return '<div class="pro-view">' +
    '<div class="pro-panel">' +
    '<div class="pro-panel-h"><div><h3>' + pxText("✨ استودیو تقویت پرامپت") + '</h3><div class="tiny">' + pxText("ایده خام خود را به یک پرامپت دقیق، ساختاریافته و حرفه‌ای تبدیل کن") + '</div></div></div>' +
    '<div class="pro-mode-pills mb12">' + styles.map(function (s) {
      return '<button type="button" class="pro-pill' + (st.style === s[0] ? ' on' : '') + '" onclick="S.pro.enhancer.style=\'' + s[0] + '\';render()">' + s[1] + '</button>';
    }).join("") + '</div>' +
    '<textarea id="proEnhInput" class="pro-textarea" placeholder="' + pxText("پرامپت ساده خود را بنویس… مثلاً: یک سایت فروشگاهی خوب طراحی کن") + '">' + h(st.prompt || "") + '</textarea>' +
    '<div class="row mt12 gap8"><div class="sp"></div>' +
    '<button type="button" class="pro-send" onclick="proRunEnhancer()">' + (st.running ? pxText("⏳ در حال ارتقا…") : pxText("✨ تقویت پرامپت")) + '</button></div></div>' +
    outHtml + '</div>';
}
window.proRunEnhancer = async function () {
  const st = S.pro.enhancer;
  if (st.running) return;
  const el = document.getElementById("proEnhInput");
  st.prompt = (el ? el.value : st.prompt || "").trim();
  if (!st.prompt) { toast(pxText("ابتدا پرامپت را بنویس"), "warn"); return; }
  st.running = true; st.last = null; render();
  try {
    const styleHints = { pro: "", coding: " [Focus: clean software engineering specs]", research: " [Focus: structured deep research & sources]", creative: " [Focus: vivid creative direction]", business: " [Focus: executive business strategy]" };
    st.last = await api("/prompt/enhance", { body: { prompt: st.prompt + (styleHints[st.style] || ""), modelId: S.chat.modelId || undefined }, long: true });
    haptic("notification", "success");
  } catch (e) {
    toast(e.message, "err");
  } finally {
    st.running = false; render();
  }
};

/* ═══════════ 6) CODE, JSON & URL LAB ═══════════ */
async function viewProCodeLab() {
  const st = S.pro.codelab;
  const tabs = [
    ["code", "💻 بازبینی و معماری کد"],
    ["url", "🌐 بازرس زنده URL/API"],
    ["json", "🧩 اعتبارسنج JSON"]
  ];

  let formHtml = "";
  if (st.tab === "code") {
    formHtml = '<div class="pro-mode-pills mb8">' +
      '<button type="button" class="pro-pill' + (st.mode === "review" ? ' on' : '') + '" onclick="S.pro.codelab.mode=\'review\';render()">🔍 بازبینی و بهینه‌سازی</button>' +
      '<button type="button" class="pro-pill' + (st.mode === "security" ? ' on' : '') + '" onclick="S.pro.codelab.mode=\'security\';render()">🛡 ممیزی امنیت</button>' +
      '<button type="button" class="pro-pill' + (st.mode === "build" ? ' on' : '') + '" onclick="S.pro.codelab.mode=\'build\';render()">🏗 طراحی معماری</button></div>' +
      '<textarea id="proLabCode" class="pro-textarea mono ltr" style="min-height:130px" placeholder="Paste code or describe the feature/architecture...">' + h(st.code || "") + '</textarea>' +
      '<div class="row mt12"><div class="sp"></div><button type="button" class="pro-send" onclick="proRunCodeLab()">' + (st.running ? pxText("⏳ در حال تحلیل…") : pxText("▶ اجرا")) + '</button></div>';
  } else if (st.tab === "url") {
    formHtml = '<input id="proLabUrl" class="pro-input ltr" type="url" placeholder="https://example.com" value="' + h(st.url || "") + '">' +
      '<div class="row mt12"><div class="sp tiny">' + pxText("وضعیت HTTP، زمان پاسخ، عنوان و متن تمیز صفحه را برمی‌گرداند.") + '</div><button type="button" class="pro-send" onclick="proRunUrlLab()">' + (st.running ? pxText("⏳ در حال بررسی…") : pxText("🌐 بررسی URL")) + '</button></div>';
  } else {
    formHtml = '<textarea id="proLabJson" class="pro-textarea mono ltr" style="min-height:110px" placeholder=\'{"user":{"name":"PIMX","active":true}}\'>' + h(st.json || "") + '</textarea>' +
      '<input id="proLabPath" class="pro-input ltr mt8" placeholder="Optional path (e.g. user.name)" value="' + h(st.path || "") + '">' +
      '<div class="row mt12"><div class="sp"></div><button type="button" class="pro-send" onclick="proRunJsonLab()">' + pxText("🧩 بررسی و استخراج") + '</button></div>';
  }

  let outHtml = "";
  if (st.running) {
    outHtml = '<div class="pro-panel">' + loading(pxText("در حال پردازش…")) + '</div>';
  } else if (st.last) {
    outHtml = '<div class="pro-panel"><div class="pro-panel-h"><h3>' + pxText("خروجی آزمایشگاه") + '</h3><button class="btn sm gho" onclick="proCopy(S.pro.codelab.last.raw || S.pro.codelab.last.html)">📋 کپی</button></div>' +
      '<div class="pro-result-box">' + (st.last.isMd ? md(st.last.raw || "") : '<pre class="mono ltr" style="white-space:pre-wrap;margin:0">' + h(st.last.raw || "") + '</pre>') + '</div></div>';
  }

  return '<div class="pro-view">' +
    '<div class="pro-panel">' +
    '<div class="pro-panel-h"><div><h3>' + pxText("💻 استودیو کد، JSON و بازرس API") + '</h3><div class="tiny">' + pxText("ابزارهای سریع برنامه‌نویسی و تست زنده") + '</div></div></div>' +
    '<div class="pro-mode-pills mb12">' + tabs.map(function (t) {
      return '<button type="button" class="pro-pill' + (st.tab === t[0] ? ' on' : '') + '" onclick="S.pro.codelab.tab=\'' + t[0] + '\';S.pro.codelab.last=null;render()">' + t[1] + '</button>';
    }).join("") + '</div>' + formHtml + '</div>' + outHtml + '</div>';
}
window.proRunCodeLab = async function () {
  const st = S.pro.codelab;
  const el = document.getElementById("proLabCode");
  st.code = (el ? el.value : st.code || "").trim();
  if (!st.code) { toast(pxText("کد یا توضیح را وارد کن"), "warn"); return; }
  st.running = true; st.last = null; render();
  try {
    const agent = st.mode === "security" ? "builtin:security" : "builtin:architect";
    const prefix = st.mode === "security" ? "Security audit this code and list vulnerabilities + fixes:\n\n" : st.mode === "build" ? "Design a clean production architecture and code for:\n\n" : "Review, optimize, and find bugs in this code:\n\n";
    const r = await api("/agents/" + encodeURIComponent(agent) + "/run", { body: { goal: prefix + st.code, modelId: S.chat.modelId || undefined }, long: true, timeout: 150000 });
    st.last = { isMd: true, raw: r.answer || "" };
  } catch (e) { toast(e.message, "err"); }
  finally { st.running = false; render(); }
};
window.proRunUrlLab = async function () {
  const st = S.pro.codelab;
  const el = document.getElementById("proLabUrl");
  st.url = (el ? el.value : st.url || "").trim();
  if (!st.url) { toast(pxText("آدرس URL را وارد کن"), "warn"); return; }
  st.running = true; st.last = null; render();
  try {
    const r = await api("/tools/url_inspector/run", { body: { url: st.url }, long: true });
    st.last = { isMd: false, raw: JSON.stringify(r.result || r, null, 2) };
  } catch (e) { toast(e.message, "err"); }
  finally { st.running = false; render(); }
};
window.proRunJsonLab = async function () {
  const st = S.pro.codelab;
  const jel = document.getElementById("proLabJson");
  const pel = document.getElementById("proLabPath");
  st.json = (jel ? jel.value : st.json || "").trim();
  st.path = (pel ? pel.value : st.path || "").trim();
  if (!st.json) { toast(pxText("متن JSON را وارد کن"), "warn"); return; }
  try {
    const parsed = JSON.parse(st.json);
    let cur = parsed;
    if (st.path) {
      st.path.split(".").filter(Boolean).forEach(function (k) { if (cur != null) cur = cur[k]; });
    }
    st.last = { isMd: false, raw: JSON.stringify(cur, null, 2) };
    toast(pxText("JSON معتبر است ✓"), "ok");
  } catch (e) {
    st.last = { isMd: false, raw: "JSON Error: " + e.message };
    toast(pxText("ساختار JSON نامعتبر است"), "err");
  }
  render();
};

/* ═══════════ REGISTER PRO VIEWS, TITLES & NAV ═══════════ */
VIEWS.agentic = viewProAgentic;
VIEWS.arena = viewProArena;
VIEWS.speedtest = viewProSpeedtest;
VIEWS.research = viewProResearch;
VIEWS.enhancer = viewProEnhancer;
VIEWS.codelab = viewProCodeLab;

Object.assign(TITLES, {
  agentic: [pxText("مرکز فرمان ایجنتیک"), pxText("اجرای خودکار و موازی ابزارها")],
  arena: [pxText("آرنای مقایسه زنده"), pxText("رقابت همزمان چند مدل")],
  speedtest: [pxText("تست سرعت زنده"), pxText("سنجش واقعی تاخیر مدل‌ها")],
  research: [pxText("استودیو تحقیق عمیق"), pxText("جستجوی موازی با منابع زنده")],
  enhancer: [pxText("تقویت هوشمند پرامپت"), pxText("تبدیل ایده به پرامپت حرفه‌ای")],
  codelab: [pxText("استودیو کد و ابزار"), pxText("بازبینی کد، JSON و بازرس API")]
});

// افزودن گروه «استودیو پیشرفته Pro» به بالای منوی کناری
if (Array.isArray(NAV) && !NAV.some(function (g) { return g.items && g.items.some(function (it) { return it.id === "agentic"; }); })) {
  NAV.splice(1, 0, {
    g: pxText("استودیو پیشرفته Pro"),
    items: [
      { id: "agentic", i: "⚡", l: pxText("مرکز ایجنتیک") },
      { id: "arena", i: "⚔️", l: pxText("آرنای زنده") },
      { id: "research", i: "🔬", l: pxText("تحقیق عمیق") },
      { id: "speedtest", i: "🚀", l: pxText("تست سرعت") },
      { id: "enhancer", i: "✨", l: pxText("تقویت پرامپت") },
      { id: "codelab", i: "💻", l: pxText("استودیو کد و API") }
    ]
  });
}

// جایگزینی تب سوم پایین با مرکز ایجنتیک برای دسترسی سریع موبایل
if (Array.isArray(TABS) && TABS.length >= 4) {
  TABS[2] = { id: "agentic", i: "⚡", l: pxText("ایجنتیک") };
}
`;
