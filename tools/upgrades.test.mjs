import test from "node:test";
import assert from "node:assert/strict";
import { diagnose } from "../src/gateway/doctor.js";
import { selectModels, resolveExplicitModel } from "../src/gateway/router.js";
import { kvPut, indexAdd } from "../src/core/kv.js";
import { listAgents } from "../src/agents/runtime.js";
import { listTools, runTool } from "../src/agents/tools.js";
function createMemoryKV() {
  const m = new Map();
  return {
    async get(k) { return m.has(k) ? m.get(k) : null; },
    async put(k, v) { m.set(k, v); },
    async delete(k) { m.delete(k); },
    async list({ prefix = "" } = {}) {
      return { keys: [...m.keys()].filter(k => k.startsWith(prefix)).map(name => ({ name })), list_complete: true };
    }
  };
}

test("API Doctor passes when third-party proxy has no /models endpoint but chat works with candidate model", async () => {
  const origFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("/models")) {
      return new Response(JSON.stringify({ error: "not found" }), { status: 404, headers: { "Content-Type": "application/json" } });
    }
    if (u.includes("/chat/completions")) {
      const body = JSON.parse(opts.body);
      if (body.stream) {
        return new Response(": keep-alive\n\ndata: {\"choices\":[{\"delta\":{\"content\":\"OK\"}}]}\n\ndata: [DONE]\n\n", {
          status: 200,
          headers: { "Content-Type": "text/event-stream" }
        });
      }
      assert.equal(body.model, "my-custom-chat-v2");
      return new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      });
    }
    return new Response("blocked", { status: 403 });
  };
  try {
    const report = await diagnose({
      baseUrl: "https://proxy.example.com/v1",
      apiKey: "sk-test-123456789",
      format: "openai",
      candidateModels: ["text-embedding-3-small", "my-custom-chat-v2"]
    });
    assert.equal(report.ok, true, "Provider test should succeed when chat works");
    assert.equal(report.info.chatOk, true);
    assert.equal(report.info.testedModel, "my-custom-chat-v2");
    assert.equal(report.info.streamOk, true);
    const modelsStep = report.steps.find(s => s.name === "/models");
    assert.equal(modelsStep.optional, true);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("API Doctor skips embedding/whisper models and retries with max_completion_tokens automatically", async () => {
  const origFetch = globalThis.fetch;
  let chatCalls = 0;
  globalThis.fetch = async (url, opts) => {
    const u = String(url);
    if (u.includes("/models")) {
      return new Response(JSON.stringify({
        data: [{ id: "text-embedding-3-large" }, { id: "whisper-1" }, { id: "custom-reasoner" }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    }
    if (u.includes("/chat/completions")) {
      const body = JSON.parse(opts.body);
      if (body.stream) {
        return new Response("data: {\"choices\":[{\"delta\":{\"content\":\"hi\"}}]}\n\n", { status: 200 });
      }
      chatCalls++;
      assert.equal(body.model, "custom-reasoner");
      if ("max_tokens" in body) {
        return new Response(JSON.stringify({ error: { message: "Unsupported parameter: max_tokens. Use max_completion_tokens instead." } }), { status: 400 });
      }
      assert.ok("max_completion_tokens" in body);
      return new Response(JSON.stringify({ choices: [{ message: { content: "OK" } }] }), { status: 200 });
    }
    return new Response("", { status: 404 });
  };
  try {
    const report = await diagnose({
      baseUrl: "https://api.custom-site.io/v1",
      apiKey: "sk-key-99999999",
      format: "openai"
    });
    assert.equal(report.ok, true);
    assert.equal(report.info.testedModel, "custom-reasoner");
    assert.equal(chatCalls, 2);
  } finally {
    globalThis.fetch = origFetch;
  }
});

test("Strict explicit model selection locks onto the exact chosen model without silently swapping", async () => {
  const env = { BOT_KV: createMemoryKV() };
  const m1 = {
    id: "m_prov1_gpt4o", slug: "prov1::gpt-4o", apiModelId: "gpt-4o",
    displayName: "GPT-4o (Site A)", providerId: "prov1", providerName: "Site A",
    enabled: true, status: "healthy", capabilities: { chat: { supported: true } }
  };
  const m2 = {
    id: "m_prov2_custom_super_long_identifier_for_testing_exact_match_1234567890",
    slug: "prov2::deepseek-v3-special", apiModelId: "deepseek-v3-special",
    displayName: "DeepSeek V3 (Site B)", providerId: "prov2", providerName: "Site B",
    enabled: true, status: "unknown", capabilities: { chat: { supported: true } }
  };
  await kvPut(env, `model:${m1.id}`, m1);
  await indexAdd(env, "models:index", m1.id);
  await kvPut(env, `model:${m2.id}`, m2);
  await indexAdd(env, "models:index", m2.id);

  // Even though m2 has status: "unknown", explicit selection MUST lock onto m2 and NOT swap to m1
  const selById = await selectModels(env, { text: "hello", opts: { modelId: m2.id, strictModel: true } });
  assert.equal(selById.strict, true);
  assert.equal(selById.chain.length, 1);
  assert.equal(selById.chain[0].id, m2.id);

  // Also works by apiModelId
  const selByApi = await selectModels(env, { text: "hello", opts: { modelId: "deepseek-v3-special", strictModel: true } });
  assert.equal(selByApi.chain.length, 1);
  assert.equal(selByApi.chain[0].id, m2.id);

  // Missing explicit model in strict mode must NOT silently pick m1
  const selMissing = await selectModels(env, { text: "hello", opts: { modelId: "non-existent-model", strictModel: true } });
  assert.equal(selMissing.chain.length, 0);
  assert.equal(selMissing.missingModelId, "non-existent-model");

  assert.equal(resolveExplicitModel([m1, m2], m2.slug).id, m2.id);
});

test("New specialist agents and agentic tools are registered and functional", async () => {
  const env = { BOT_KV: createMemoryKV() };
  const agents = await listAgents(env);
  const keys = agents.map(a => a.key);
  for (const k of ["architect", "deep_research", "devops", "tutor"]) {
    assert.ok(keys.includes(k), `Missing builtin agent: ${k}`);
  }

  const tools = listTools().map(t => t.name);
  for (const t of ["parallel_web_search", "url_inspector", "json_transform", "model_speedtest", "quick_compare"]) {
    assert.ok(tools.includes(t), `Missing tool: ${t}`);
  }

  const res = await runTool(env, "json_transform", {
    data: JSON.stringify({ bot: { name: "PIMX", version: 2, fast: true } }),
    path: "bot.name"
  });
  assert.equal(res.ok, true);
  assert.equal(res.result.value, "PIMX");
});

test("Mini App Pro views & CSS render cleanly with valid JS syntax", async () => {
  const { miniAppResponse } = await import("../src/miniapp/index.js");
  const html = await miniAppResponse().text();
  for (const marker of [".pro-hero", ".pro-grid", "viewProAgentic", "viewProArena", "viewProSpeedtest", "viewProResearch", "viewProEnhancer", "viewProCodeLab", "homeAskPro"]) {
    assert.ok(html.includes(marker), `missing ${marker}`);
  }
  const scripts = [...html.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].map(m => m[1].trim()).filter(Boolean);
  assert.ok(scripts.length >= 1);
  for (const code of scripts) {
    assert.doesNotThrow(() => new Function(code));
  }
});

test("json_transform tool validates and extracts nested paths", async () => {
  const { runTool } = await import("../src/agents/tools.js");
  const res = await runTool({}, "json_transform", { data: '{"bot":{"name":"PIMXAGENT","ultra":true}}', path: "bot.name" }, { confirmed: true });
  assert.equal(res.ok, true);
  assert.equal(res.result.value, "PIMXAGENT");
});
