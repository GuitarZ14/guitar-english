import { getApiKey } from "./store.js";

export function aiConfig(state) {
  const ai = state.settings?.ai || {};
  return {
    baseUrl: (ai.baseUrl || "https://api.deepseek.com/v1").replace(/\/+$/, ""),
    model: ai.model || "deepseek-chat",
    remember: !!ai.remember,
    key: getApiKey(),
  };
}

function extractJson(text) {
  const s = String(text || "").trim();
  try {
    return JSON.parse(s);
  } catch {}
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(s.slice(start, end + 1));
    } catch {}
  }
  return null;
}

export async function chat(state, messages, { json = false, maxTokens = 600, timeout = 30000 } = {}) {
  const cfg = aiConfig(state);
  if (!cfg.key) throw new Error("还没有填写 API Key。请到「设置」里填入你自己的 Key。");
  if (!/^https?:\/\//.test(cfg.baseUrl)) throw new Error("Base URL 需要以 http:// 或 https:// 开头。");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res;
  try {
    res = await fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.key}`,
      },
      body: JSON.stringify({
        model: cfg.model,
        messages,
        temperature: 0.3,
        max_tokens: maxTokens,
      }),
      signal: ctrl.signal,
    });
  } catch (e) {
    clearTimeout(timer);
    if (e.name === "AbortError") throw new Error("请求超时。请检查网络，或换一个 Base URL。");
    throw new Error(`浏览器直连失败：${e.message}。可能是 CORS 限制，或 Base URL 不对。`);
  }
  clearTimeout(timer);
  const text = await res.text();
  if (!res.ok) {
    let detail = text.slice(0, 300);
    try {
      const j = JSON.parse(text);
      detail = j.error?.message || j.message || detail;
    } catch {}
    throw new Error(`API 返回 ${res.status}：${detail}`);
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("API 返回的不是 JSON，请检查 Base URL 是否兼容 OpenAI 格式。");
  }
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new Error("API 没有返回内容。");
  if (!json) return content;
  const parsed = extractJson(content);
  if (!parsed) throw new Error("AI 返回的内容无法解析为 JSON。");
  return parsed;
}

export async function testConnection(state) {
  return chat(
    state,
    [
      { role: "system", content: "You are a connectivity test. Reply with exactly: OK" },
      { role: "user", content: "OK?" },
    ],
    { maxTokens: 10, timeout: 20000 }
  );
}

const SYSTEM = `You are a patient guitar teacher and English coach for a Chinese-speaking guitar teacher.
The student's English level is roughly B1. You correct English used in real guitar lessons.
Be concrete, brief, and encouraging. Do not invent facts about the student's playing.
Return STRICT JSON only, with this shape:
{"score":0-3,"strengths":["..."],"fixes":[{"original":"...","better":"...","why":"..."}],"corrected":"...","next":"..."}
score: 0 = cannot understand, 1 = understandable with effort, 2 = clear, 3 = clear and natural.`;

export async function reviewAnswer(state, { task, answer, target = "", level = "B1" }) {
  const user = `Task: ${task}
Student level: ${level}
Target language / content points: ${target || "(none)"}
Student's answer:
"""${answer}"""
Evaluate the answer. Focus on whether the message is clear in a guitar lesson, and on 1-3 concrete language fixes.`;
  return chat(
    state,
    [
      { role: "system", content: SYSTEM },
      { role: "user", content: user },
    ],
    { json: true, maxTokens: 700 }
  );
}

export function aiErrorText(e) {
  const msg = String(e?.message || e || "未知错误");
  return msg.replace(/sk-[A-Za-z0-9_-]+/g, "sk-***");
}
