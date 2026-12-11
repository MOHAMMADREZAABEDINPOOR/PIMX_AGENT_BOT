import { pxText, pxTemplate } from '../i18n/server.js';
// ─────────────────────────────────────────────
// 🤖 Agent Runtime — Planner، Tool Executor، Multi-Agent، Self-Correction
// خروجی فقط خلاصه اجرای امن است (بدون chain-of-thought خام)
// ─────────────────────────────────────────────
import { kvGet, kvPut, kvDel, indexAdd, indexRemove, readMany, newId, nowIso } from "../core/kv.js";
import { audit } from "../core/audit.js";
import { route, complete, completeJson, classifyTask } from "../gateway/router.js";
import { listTools, runTool, toolSchemas, getTool } from "./tools.js";

export const AGENT_INDEX = "agents:index";
const aKey = id => `agent:${id}`;
const runKey = id => `agentrun:${id}`;
export const RUN_INDEX = "agentruns:index";

// ── عاملهای پیشفرض ────────────────────────────
export const BUILTIN_AGENTS = {
  master: {
    name: "Master Agent",
    get description(){return pxText("هدف را تحلیل و به عاملهای تخصصی واگذار میکند")},
    systemPrompt: "You are the master orchestrator of PIMXAGENT. Break goals into steps, delegate to specialist agents/tools, verify results and produce a final answer. Be concise and factual. Never fabricate data.",
    tools: ["web_search", "fetch_page", "calculator", "list_models", "memory_search", "ai_council"],
    task: "reasoning", maxSteps: 8
  },
  research: {
    name: "Research Agent",
    get description(){return pxText("تحقیق چندمرحلهای با منابع و راستیآزمایی")},
    systemPrompt: "You are a rigorous research agent. Search, read sources, cross-check claims, cite URLs, and clearly flag uncertainty. Never invent sources.",
    tools: ["web_search", "fetch_page"],
    task: "research", maxSteps: 10
  },
  coding: {
    name: "Coding Agent",
    get description(){return pxText("تولید، دیباگ و بازآرایی کد")},
    systemPrompt: "You are an expert software engineer. Produce complete, correct, secure code. Explain briefly. Prefer standard libraries and existing project conventions.",
    tools: ["code_analysis", "github_repo", "fetch_page"],
    task: "coding", maxSteps: 6
  },
  security: {
    name: "Security Agent",
    get description(){return pxText("بررسی امنیتی کد و پیکربندی")},
    systemPrompt: "You are a security auditor. Identify vulnerabilities with severity, evidence and concrete fixes. Do not guess: base findings on the provided code and tool output.",
    tools: ["code_analysis", "github_repo"],
    task: "coding", maxSteps: 5
  },
  data: {
    name: "Data Analyst",
    get description(){return pxText("تحلیل داده CSV/JSON و آمار")},
    systemPrompt: "You are a data analyst. Use the data_analyze tool for real numbers; never estimate statistics yourself. Explain findings in plain language.",
    tools: ["data_analyze", "calculator"],
    task: "data", maxSteps: 6
  },
  factcheck: {
    name: "Fact Checker",
    get description(){return pxText("بررسی صحت ادعا با شواهد و درجه اطمینان")},
    systemPrompt: "You are a fact checker. Identify the claim, gather independent evidence, compare sources, detect contradictions, then output a verdict (true/false/partly true/unverifiable) with a confidence percentage and citations.",
    tools: ["web_search", "fetch_page"],
    task: "research", maxSteps: 8
  },
  api: {
    name: "API Agent",
    get description(){return pxText("عیبیابی و مدیریت پروایدرها/مدلها")},
    systemPrompt: "You manage AI infrastructure. Use tools to inspect real registry data and diagnose endpoints. Never invent model names, latency or health values.",
    tools: ["provider_diagnose", "list_models", "http_request"],
    task: "chat", maxSteps: 6
  },
  writer: {
    name: "Writer Agent",
    get description(){return pxText("تولید محتوای نوشتاری")},
    systemPrompt: "You are a professional writer. Match the requested tone, structure and language. Be vivid but accurate.",
    tools: [],
    task: "writing", maxSteps: 3
  },
  vision: {
    name: "Vision Agent",
    get description(){return pxText("تحلیل تصویر و استخراج متن")},
    systemPrompt: "You analyze images precisely: describe content, extract text verbatim when asked, and state what is unclear.",
    tools: [],
    task: "vision", maxSteps: 3
  },
  architect: {
    name: "System Architect",
    get description(){return pxText("طراحی معماری نرم‌افزار، بازبینی کد و راهکارهای مقیاس‌پذیر")},
    systemPrompt: "You are a principal software architect. Design clean, fast, secure, production-ready architectures. Provide concrete schemas, trade-offs, and actionable implementation steps.",
    tools: ["code_analysis", "github_repo", "url_inspector"],
    task: "coding", maxSteps: 6
  },
  deep_research: {
    name: "Deep Researcher",
    get description(){return pxText("تحقیق عمیق موازی با چند جستجوی همزمان، خواندن منابع و جمع‌بندی مستند")},
    systemPrompt: "You are a fast deep-research specialist. Run parallel web searches, inspect authoritative pages, cross-verify facts, and produce a concise, structured executive brief with clickable sources.",
    tools: ["parallel_web_search", "web_search", "url_inspector", "fetch_page"],
    task: "research", maxSteps: 6
  },
  devops: {
    name: "Cloudflare & DevOps",
    get description(){return pxText("عیب‌یابی API، بهینه‌سازی Cloudflare Workers، تست سرعت و سلامت زیرساخت")},
    systemPrompt: "You are a DevOps and Cloudflare Workers expert. Diagnose endpoints, measure live latency, identify bottlenecks, and give exact fixes.",
    tools: ["provider_diagnose", "model_speedtest", "url_inspector", "list_models"],
    task: "coding", maxSteps: 5
  },
  tutor: {
    name: "Smart Tutor",
    get description(){return pxText("آموزش گام‌به‌گام مفاهیم سخت همراه با مثال عملی و آزمون کوتاه")},
    systemPrompt: "You are an engaging, crystal-clear tutor. Break down complex concepts step by step with concrete examples, analogies, and a brief 2-question check at the end.",
    tools: ["calculator", "web_search"],
    task: "reasoning", maxSteps: 4
  }
};

export async function listAgents(env) {
  const ids = await kvGet(env, AGENT_INDEX, []);
  const custom = await readMany(env, ids.map(aKey));
  const builtins = Object.entries(BUILTIN_AGENTS).map(([key, a]) => ({
    id: `builtin:${key}`, key, builtin: true, enabled: true,
    ...a, preferredModels: [], memory: true, knowledge: true
  }));
  return [...builtins, ...custom];
}

export async function getAgent(env, id) {
  if (String(id).startsWith("builtin:")) {
    const key = String(id).slice(8);
    const a = BUILTIN_AGENTS[key];
    return a ? { id, key, builtin: true, enabled: true, preferredModels: [], memory: true, knowledge: true, ...a } : null;
  }
  return kvGet(env, aKey(id), null);
}

export async function createAgent(env, input, userId = 0) {
  const agent = {
    id: newId("agent"),
    name: String(input.name || "Agent").slice(0, 60),
    description: String(input.description || "").slice(0, 300),
    systemPrompt: String(input.systemPrompt || "").slice(0, 4000),
    preferredModels: input.preferredModels || [],
    tools: (input.tools || []).filter(t => getTool(t)),
    task: input.task || "chat",
    memory: input.memory !== false,
    knowledge: input.knowledge !== false,
    permissions: input.permissions || ["read"],
    budget: Number(input.budget || 0),
    maxSteps: Math.min(20, Number(input.maxSteps || 6)),
    enabled: input.enabled !== false,
    createdAt: nowIso(), createdBy: userId, runs: 0
  };
  await kvPut(env, aKey(agent.id), agent);
  await indexAdd(env, AGENT_INDEX, agent.id);
  await audit(env, { userId, action: "agent.create", resource: agent.id, meta: { name: agent.name } });
  return agent;
}

export async function updateAgent(env, id, patch, userId = 0) {
  const a = await getAgent(env, id);
  if (!a) throw new Error(pxText("عامل یافت نشد"));
  if (a.builtin) throw new Error(pxText("عاملهای پیشفرض قابل ویرایش نیستند — ابتدا کپی بگیرید"));
  const next = { ...a };
  for (const k of ["name", "description", "systemPrompt", "task", "enabled", "memory", "knowledge", "budget"]) {
    if (patch[k] !== undefined) next[k] = patch[k];
  }
  if (patch.tools) next.tools = patch.tools.filter(t => getTool(t));
  if (patch.preferredModels) next.preferredModels = patch.preferredModels;
  if (patch.maxSteps) next.maxSteps = Math.min(20, Number(patch.maxSteps));
  next.updatedAt = nowIso();
  await kvPut(env, aKey(id), next);
  await audit(env, { userId, action: "agent.update", resource: id });
  return next;
}

export async function duplicateAgent(env, id, userId = 0) {
  const a = await getAgent(env, id);
  if (!a) throw new Error(pxText("عامل یافت نشد"));
  return createAgent(env, { ...a, name: `${a.name} (Copy)` }, userId);
}

export async function deleteAgent(env, id, userId = 0) {
  if (String(id).startsWith("builtin:")) throw new Error(pxText("عامل پیشفرض حذف نمیشود"));
  await kvDel(env, aKey(id));
  await indexRemove(env, AGENT_INDEX, id);
  await audit(env, { userId, action: "agent.delete", resource: id });
  return true;
}

// ── Execution timeline ────────────────────────
class Timeline {
  constructor(onUpdate) { this.steps = []; this.onUpdate = onUpdate; }
  async add(label, status = "running", detail = "") {
    const s = { label, status, detail: String(detail).slice(0, 200), ts: nowIso() };
    this.steps.push(s);
    if (this.onUpdate) await this.onUpdate(this.render(), this.steps);
    return s;
  }
  async finish(step, status = "done", detail = "") {
    step.status = status;
    if (detail) step.detail = String(detail).slice(0, 200);
    if (this.onUpdate) await this.onUpdate(this.render(), this.steps);
  }
  render() {
    const icon = s => ({ running: "◌", done: "✓", fail: "✗", skip: "–" })[s.status] || "•";
    return this.steps.map(s => `${icon(s)} ${s.label}${s.detail ? ` — ${s.detail}` : ""}`).join("\n");
  }
}

// ── Planner ───────────────────────────────────
export async function makePlan(env, goal, agent, availableTools, opts = {}) {
  if (!availableTools.length) {
    return { complex: false, steps: [{ title: pxText("پاسخ مستقیم"), tool: null }], final: "" };
  }
  const toolList = availableTools.map(t => `- ${t.name}: ${t.description}`).join("\n");
  const prompt = `Goal: ${goal}\n\nAvailable tools:\n${toolList}\n\nReturn ONLY JSON:\n{"complex":true|false,"steps":[{"title":"short step title","tool":"tool_name or null","args":{},"parallel":true|false,"why":"short reason"}],"final":"deliverable"}\nRules: Max 4 steps. Mark independent read-only steps with "parallel":true and provide exact JSON "args" directly when possible. If no external tool is needed, set complex=false.`;
  try {
    const { json } = await completeJson(env, prompt, {
      system: "You are a fast, precise planning module. Output strict JSON only.",
      maxTokens: 650, temperature: 0.1, task: "fast", modelId: opts.modelId, allowFallback: true
    });
    const steps = Array.isArray(json.steps) ? json.steps.slice(0, 5) : [];
    const hasTool = steps.some(s => s.tool && availableTools.find(t => t.name === s.tool));
    return { complex: (!!json.complex || hasTool) && steps.length > 0 && hasTool, steps, final: json.final || "" };
  } catch {
    return { complex: false, steps: [{ title: pxText("پاسخ مستقیم"), tool: null }], final: "" };
  }
}

// ── Agent run ─────────────────────────────────
export async function runAgent(env, { agentId = "builtin:master", goal, userId = 0, onUpdate, context = "", maxSteps, confirmDangerous = false, modelId = null }) {
  const agent = await getAgent(env, agentId);
  if (!agent) throw new Error(pxText("عامل یافت نشد"));
  const runId = newId("run");
  const timeline = new Timeline(onUpdate);
  const budgetSteps = Math.min(agent.maxSteps || 6, maxSteps || agent.maxSteps || 6);
  const tools = listTools({ includeDangerous: confirmDangerous }).filter(t => !agent.tools?.length || agent.tools.includes(t.name));
  const run = {
    id: runId, agentId, agentName: agent.name, goal: String(goal).slice(0, 2000),
    userId, startedAt: nowIso(), status: "running", steps: [], toolCalls: [], cost: 0, tokens: 0
  };
  await kvPut(env, runKey(runId), run);
  await indexAdd(env, RUN_INDEX, runId);

  const planStep = await timeline.add(pxText("برنامهریزی"));
  const plan = await makePlan(env, goal, agent, tools, { modelId: modelId || agent.preferredModels?.[0] });
  await timeline.finish(planStep, "done", plan.complex ? pxTemplate`${plan.steps.length} مرحله` : pxText("پاسخ مستقیم"));
  run.plan = plan;

  const findings = [];
  let totalCost = 0, totalTokens = 0;

  // اجرای موازی و هوشمند ابزارها بر اساس پلن (با self-correction)
  if (plan.complex) {
    const execSteps = plan.steps.slice(0, budgetSteps);
    const executeOne = async (step) => {
      const st = await timeline.add(step.title || pxText("مرحله"));
      const toolDef = step.tool ? tools.find(t => t.name === step.tool) : null;
      if (!toolDef) {
        await timeline.finish(st, "skip", pxText("ابزار لازم نبود"));
        return;
      }
      const hasInlineArgs = step.args && typeof step.args === "object" && Object.keys(step.args).length > 0;
      const argsRes = hasInlineArgs ? step.args : await buildToolArgs(env, step, goal, findings, toolDef);
      let result = await runTool(env, step.tool, argsRes, { userId, confirmed: confirmDangerous });
      let attempt = 1;
      while (!result.ok && attempt < 2 && !result.needsConfirmation) {
        const fixed = await repairToolArgs(env, step, goal, argsRes, result.error, toolDef);
        if (!fixed) break;
        result = await runTool(env, step.tool, fixed, { userId, confirmed: confirmDangerous });
        attempt++;
      }
      run.toolCalls.push({ tool: step.tool, ok: result.ok, ms: result.ms, error: result.error || null, attempts: attempt });
      if (result.ok) {
        findings.push({ step: step.title, tool: step.tool, data: truncate(result.result) });
        await timeline.finish(st, "done", result.ms ? `${result.ms}ms` : "");
      } else {
        await timeline.finish(st, "fail", result.error || pxText("ناموفق"));
      }
    };

    // گام‌های مستقل را موازی اجرا کن تا سرعت ۲ تا ۴ برابر شود
    const parallelBatch = execSteps.filter(s => s.parallel !== false && s.tool);
    const sequentialBatch = execSteps.filter(s => s.parallel === false || !s.tool);
    if (parallelBatch.length > 1) {
      await Promise.all(parallelBatch.map(executeOne));
    } else {
      for (const s of parallelBatch) await executeOne(s);
    }
    for (const s of sequentialBatch) await executeOne(s);
    await kvPut(env, runKey(runId), { ...run, steps: timeline.steps });
  }

  // سنتز نهایی
  const synthStep = await timeline.add(pxText("تولید پاسخ نهایی"));
  const evidence = findings.length
    ? `\n\nTool findings (real data — use only this, do not invent):\n${findings.map((f, i) => `[${i + 1}] ${f.tool} → ${JSON.stringify(f.data).slice(0, 2500)}`).join("\n")}`
    : "";
  const system = `${agent.systemPrompt}\n\nRules: cite sources when available, state uncertainty explicitly, never fabricate numbers or URLs. Answer in the user's language (Persian if the request is Persian).`;
  let final;
  try {
    final = await complete(env, `${context ? `Context:\n${context}\n\n` : ""}Goal: ${goal}${evidence}${plan.final ? `\n\nDeliverable: ${plan.final}` : ""}`, {
      system, task: agent.task || classifyTask(goal), maxTokens: 2600, temperature: 0.5, userId,
      modelId: modelId || agent.preferredModels?.[0]
    });
    await timeline.finish(synthStep, "done", final.displayName || final.model);
  } catch (e) {
    await timeline.finish(synthStep, "fail", String(e.message || e).slice(0, 120));
    run.status = "failed";
    run.error = String(e.message || e);
    run.finishedAt = nowIso();
    run.steps = timeline.steps;
    await kvPut(env, runKey(runId), run);
    throw e;
  }
  totalCost += final.cost || 0;
  totalTokens += (final.promptTokens || 0) + (final.completionTokens || 0);

  run.status = "done";
  run.finishedAt = nowIso();
  run.steps = timeline.steps;
  run.answer = final.text;
  run.model = final.model;
  run.cost = totalCost;
  run.tokens = totalTokens;
  await kvPut(env, runKey(runId), run);
  await audit(env, { userId, action: "agent.run", resource: agentId, meta: { runId, tools: run.toolCalls.length, model: final.model } });

  if (!agent.builtin) {
    const a = await getAgent(env, agentId);
    if (a) { a.runs = (a.runs || 0) + 1; await kvPut(env, aKey(agentId), a); }
  }

  return {
    runId, answer: final.text, model: final.model, displayName: final.displayName,
    timeline: timeline.render(), steps: timeline.steps, toolCalls: run.toolCalls,
    plan, cost: totalCost, tokens: totalTokens, latency: final.latency,
    sources: extractSources(findings)
  };
}

function truncate(data) {
  const s = JSON.stringify(data ?? null);
  if (s.length <= 4000) return data;
  try { return JSON.parse(s.slice(0, 4000) + (s.endsWith("}") ? "}" : "")); } catch { return s.slice(0, 4000); }
}

function extractSources(findings) {
  const out = [];
  for (const f of findings) {
    const d = f.data;
    if (d?.results) for (const r of d.results) if (r.url) out.push({ title: r.title || r.url, uri: r.url });
    if (d?.url) out.push({ title: d.title || d.url, uri: d.url });
  }
  const seen = new Set();
  return out.filter(s => !seen.has(s.uri) && seen.add(s.uri)).slice(0, 8);
}

async function buildToolArgs(env, step, goal, findings, tool) {
  if (!tool) return {};
  const props = Object.keys(tool.input?.properties || {});
  // مسیر سریع برای ابزارهای تکپارامتری
  if (props.length === 1 && ["query", "expression", "code", "data", "url", "repo", "sql"].includes(props[0])) {
    if (props[0] === "query") return { query: `${goal}`.slice(0, 300) };
  }
  const prompt = `Tool: ${tool.name}\nDescription: ${tool.description}\nJSON schema: ${JSON.stringify(tool.input)}\nGoal: ${goal}\nStep: ${step.title}\nPrior findings: ${JSON.stringify(findings).slice(0, 1200)}\n\nReturn ONLY the JSON arguments object for this tool.`;
  try {
    const { json } = await completeJson(env, prompt, { system: "Output strict JSON arguments only.", maxTokens: 400, temperature: 0.1, task: "data" });
    return json;
  } catch {
    return props.includes("query") ? { query: String(goal).slice(0, 300) } : {};
  }
}

async function repairToolArgs(env, step, goal, prevArgs, error, tool) {
  try {
    const { json } = await completeJson(env,
      `The tool call failed.\nTool: ${tool.name}\nSchema: ${JSON.stringify(tool.input)}\nArguments used: ${JSON.stringify(prevArgs)}\nError: ${error}\nGoal: ${goal}\n\nReturn ONLY corrected JSON arguments.`,
      { system: "Output strict JSON only.", maxTokens: 300, temperature: 0.1, task: "data" });
    return json;
  } catch { return null; }
}

export async function getRun(env, id) { return kvGet(env, runKey(id), null); }

export async function listRuns(env, limit = 20) {
  const ids = (await kvGet(env, RUN_INDEX, [])).slice(-limit).reverse();
  const rows = await readMany(env, ids.map(runKey));
  return rows.map(r => ({
    id: r.id, agentName: r.agentName, goal: (r.goal || "").slice(0, 120), status: r.status,
    startedAt: r.startedAt, finishedAt: r.finishedAt, model: r.model, tools: r.toolCalls?.length || 0, cost: r.cost
  }));
}

// تحقیق چندمرحلهای اختصاصی (Question → Search → Verify → Report)
export async function researchReport(env, topic, { userId = 0, onUpdate, depth = 3 } = {}) {
  return runAgent(env, {
    agentId: "builtin:research",
    goal: `Produce a well-structured research report about: ${topic}. Include key facts, current developments, at least ${depth} independent sources with URLs, contradictions if any, and a short conclusion.`,
    userId, onUpdate
  });
}

export async function factCheck(env, claim, { userId = 0, onUpdate } = {}) {
  return runAgent(env, {
    agentId: "builtin:factcheck",
    goal: `Fact-check this claim and output: Verdict, Confidence %, Evidence with URLs, and what remains uncertain.\n\nClaim: ${claim}`,
    userId, onUpdate
  });
}

// ─────────────────────────────────────────────
// ⚡ Auto-Agentic Mode — تصمیم هوشمند ابزار + اجرای موازی + پاسخ دقیق
// ─────────────────────────────────────────────
export async function runAutoAgentic(env, { goal, userId = 0, modelId = null, onUpdate = null, context = "" }) {
  const g = String(goal || "").trim();
  if (!g) throw new Error(pxText("هدف خالی است"));
  let agentId = "builtin:master";
  if (/https?:\/\/\S+|سایت|لینک|صفحه/i.test(g) && /تست|بررسی|api|وضعیت|سالم/i.test(g)) {
    agentId = "builtin:devops";
  } else if (/تحقیق|جستجو|اخبار|آخرین|جدیدترین|مقایسه.*بازار|research|latest|news/i.test(g)) {
    agentId = "builtin:deep_research";
  } else if (/معماری|کد|دیباگ|باگ|refactor|code|function|typescript|python|worker/i.test(g)) {
    agentId = "builtin:architect";
  } else if (/راستی‌آزمایی|درست است|شایعه|fact.?check/i.test(g)) {
    agentId = "builtin:factcheck";
  }
  return runAgent(env, { agentId, goal: g, userId, modelId, onUpdate, context, maxSteps: 4 });
}

// ─────────────────────────────────────────────
// ⚔️ Live Arena — مقایسه همزمان چند مدل روی یک سوال
// ─────────────────────────────────────────────
export async function runLiveArena(env, { prompt, modelIds = [], count = 3, userId = 0 }) {
  const { listModels } = await import("../gateway/models.js");
  const all = await listModels(env, { enabled: true });
  const chatModels = all.filter(m => m.capabilities?.chat?.supported !== false && !m.capabilities?.embedding?.supported);

  let picked = [];
  if (Array.isArray(modelIds) && modelIds.length) {
    for (const id of modelIds) {
      const hit = chatModels.find(m => m.id === id || m.apiModelId === id || m.slug === id);
      if (hit && !picked.some(x => x.id === hit.id)) picked.push(hit);
    }
  }
  if (picked.length < 2) {
    const healthy = chatModels.filter(m => m.status === "healthy");
    const pool = healthy.length >= 2 ? healthy : chatModels;
    const seenProv = new Set(picked.map(m => m.providerId));
    for (const m of pool) {
      if (picked.length >= count) break;
      if (picked.some(x => x.id === m.id)) continue;
      if (!seenProv.has(m.providerId) || pool.length <= count) {
        picked.push(m);
        seenProv.add(m.providerId);
      }
    }
    for (const m of pool) {
      if (picked.length >= count) break;
      if (!picked.some(x => x.id === m.id)) picked.push(m);
    }
  }
  if (!picked.length) throw new Error(pxText("هیچ مدلی برای مقایسه در رجیستری موجود نیست."));

  const results = await Promise.all(picked.map(async (m) => {
    const t0 = Date.now();
    try {
      const r = await route(env, [{ role: "user", content: prompt }], {
        modelId: m.id, strictModel: true, maxTokens: 900, temperature: 0.5, userId, skipCache: true
      });
      return {
        ok: true,
        modelId: m.id,
        model: r.model,
        displayName: m.displayName || m.apiModelId,
        provider: m.providerName || r.providerName,
        latency: r.latency || (Date.now() - t0),
        tokens: (r.promptTokens || 0) + (r.completionTokens || 0),
        cost: r.cost || 0,
        text: r.text || ""
      };
    } catch (e) {
      return {
        ok: false,
        modelId: m.id,
        model: m.apiModelId,
        displayName: m.displayName || m.apiModelId,
        provider: m.providerName,
        latency: Date.now() - t0,
        error: String(e.message || e).slice(0, 180)
      };
    }
  }));

  results.sort((a, b) => (b.ok - a.ok) || ((a.latency || 9e9) - (b.latency || 9e9)));
  return { prompt, count: results.length, fastest: results.find(r => r.ok) || null, results };
}

// ─────────────────────────────────────────────
// ⚡ Live SpeedTest — سنجش سریع تاخیر واقعی مدل‌ها به صورت موازی
// ─────────────────────────────────────────────
export async function runSpeedTest(env, { limit = 6 } = {}) {
  const { listModels } = await import("../gateway/models.js");
  const all = await listModels(env, { enabled: true });
  const chatModels = all
    .filter(m => m.capabilities?.chat?.supported !== false && !m.capabilities?.embedding?.supported)
    .slice(0, limit);

  if (!chatModels.length) return { tested: 0, ok: 0, fastest: null, results: [] };

  const results = await Promise.all(chatModels.map(async (m) => {
    const t0 = Date.now();
    try {
      const r = await route(env, [{ role: "user", content: "Reply with: OK" }], {
        modelId: m.id, strictModel: true, maxTokens: 16, temperature: 0, timeout: 12000, skipCache: true
      });
      return {
        ok: true,
        modelId: m.id,
        name: m.displayName || m.apiModelId,
        apiModelId: m.apiModelId,
        provider: m.providerName || r.providerName,
        latency: r.latency || (Date.now() - t0)
      };
    } catch (e) {
      return {
        ok: false,
        modelId: m.id,
        name: m.displayName || m.apiModelId,
        apiModelId: m.apiModelId,
        provider: m.providerName,
        latency: Date.now() - t0,
        error: String(e.message || e).slice(0, 140)
      };
    }
  }));

  results.sort((a, b) => (b.ok - a.ok) || (a.latency - b.latency));
  return {
    tested: results.length,
    ok: results.filter(r => r.ok).length,
    fastest: results.find(r => r.ok) || null,
    results
  };
}

// ─────────────────────────────────────────────
// ✨ Smart Prompt Enhancer — تبدیل پرامپت ساده به پرامپت حرفه‌ای
// ─────────────────────────────────────────────
export async function enhancePrompt(env, { prompt, modelId = null, userId = 0 }) {
  const sys = "You are an elite prompt engineer. Rewrite the user's rough request into a clear, structured, high-precision prompt in the same language (Persian if input is Persian). Output ONLY the improved prompt without preamble or explanation.";
  const res = await complete(env, `Original prompt:
${prompt}`, {
    system: sys, task: "writing", maxTokens: 900, temperature: 0.4, userId, modelId, allowFallback: !modelId
  });
  return { original: prompt, enhanced: (res.text || "").trim(), model: res.model, latency: res.latency };
}
