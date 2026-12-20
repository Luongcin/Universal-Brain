"use strict";
const { randomUUID, timingSafeEqual } = require("node:crypto");

const ALLOWED_ORIGIN = "https://luongcin.github.io";
function sameSecret(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
async function requestJson(url, token, body, timeoutMs) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }
}
module.exports = async function handler(req, res) {
  const requestId = randomUUID();
  res.setHeader("X-Request-Id", requestId);
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  const origin = req.headers && req.headers.origin;
  if (origin && origin !== ALLOWED_ORIGIN) return res.status(403).json({ error: "Origin không được phép.", requestId });
  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "Chỉ hỗ trợ POST.", requestId });

  const expectedToken = process.env.UB_ACCESS_TOKEN;
  const suppliedToken = String(req.headers && req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!expectedToken) return res.status(503).json({ error: "Thiếu UB_ACCESS_TOKEN.", ready: false, requestId });
  if (!sameSecret(suppliedToken, expectedToken)) return res.status(401).json({ error: "Mã truy cập backend không hợp lệ.", requestId });

  const checks = {
    accessToken: true,
    modelApiKey: Boolean(process.env.OPENAI_API_KEY),
    modelName: Boolean(process.env.OPENAI_MODEL),
    redisUrl: Boolean(process.env.UPSTASH_REDIS_REST_URL),
    redisToken: Boolean(process.env.UPSTASH_REDIS_REST_TOKEN),
    redisReachable: false,
    modelReachable: false
  };
  const redisUrl = String(process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (redisUrl && redisToken) {
    try {
      if (new URL(redisUrl).protocol !== "https:") throw Error("HTTPS required");
      const response = await requestJson(redisUrl + "/pipeline", redisToken, [["PING"]], 5000);
      const data = await response.json().catch(() => null);
      checks.redisReachable = Boolean(response.ok && Array.isArray(data) && data[0] &&
        !data[0].error && String(data[0].result).toUpperCase() === "PONG");
    } catch (_) { checks.redisReachable = false; }
  }

  if (checks.modelApiKey && checks.modelName) {
    try {
      const rawBase = process.env.OPENAI_BASE_URL || "https://api.openai.com/v1";
      const base = rawBase.replace(/\/+$/, "");
      const response = await requestJson(base + "/chat/completions", process.env.OPENAI_API_KEY, {
        model: process.env.OPENAI_MODEL,
        messages: [{ role: "user", content: "Reply with OK only." }],
        temperature: 0,
        max_tokens: 4
      }, 12000);
      const result = await response.json().catch(() => null);
      checks.modelReachable = Boolean(response.ok && result && Array.isArray(result.choices) &&
        result.choices[0] && result.choices[0].message &&
        typeof result.choices[0].message.content === "string" &&
        result.choices[0].message.content.trim());
    } catch (_) { checks.modelReachable = false; }
  }

  const ready = checks.accessToken && checks.modelApiKey && checks.modelName &&
    checks.redisUrl && checks.redisToken && checks.redisReachable && checks.modelReachable;
  return res.status(ready ? 200 : 503).json({
    ready,
    checks,
    note: "Chỉ trả về trạng thái cấu hình/kết nối; không bao giờ trả giá trị bí mật.",
    requestId
  });
};
