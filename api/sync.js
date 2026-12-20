"use strict";
const { createHash, randomUUID, timingSafeEqual } = require("node:crypto");

const ALLOWED_ORIGIN = "https://luongcin.github.io";
const MAX_BODY_BYTES = 4 * 1024 * 1024;
const MAX_CIPHERTEXT_CHARS = 5_200_000;
const CAS_SCRIPT = [
  "local raw = redis.call('GET', KEYS[1])",
  "local current = 0",
  "if raw then",
  "  local ok, value = pcall(cjson.decode, raw)",
  "  if ok and value and value.version then current = tonumber(value.version) or 0 end",
  "end",
  "local expected = tonumber(ARGV[1])",
  "if current ~= expected then return -current - 1 end",
  "redis.call('SET', KEYS[1], ARGV[2])",
  "return current + 1"
].join("\n");

function sameSecret(a, b) {
  const left = Buffer.from(String(a || ""), "utf8");
  const right = Buffer.from(String(b || ""), "utf8");
  return left.length === right.length && timingSafeEqual(left, right);
}
function clientAddress(req) {
  const headers = req.headers || {};
  return String(headers["x-real-ip"] || headers["x-forwarded-for"] || "unknown").split(",")[0].trim().slice(0, 100);
}
function parseBody(req) {
  let body = req.body;
  if (typeof body === "string") body = JSON.parse(body);
  if (!body || typeof body !== "object" || Array.isArray(body)) throw Error("JSON request không hợp lệ.");
  if (Buffer.byteLength(JSON.stringify(body), "utf8") > MAX_BODY_BYTES) throw Error("Request vượt giới hạn 4 MB.");
  return body;
}
async function redisCommands(redisUrl, redisToken, commands) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(redisUrl + "/pipeline", {
      method: "POST",
      headers: { Authorization: "Bearer " + redisToken, "Content-Type": "application/json" },
      body: JSON.stringify(commands),
      signal: controller.signal
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !Array.isArray(data) || data.some(item => item && item.error)) {
      throw Error("Kho đồng bộ không phản hồi hợp lệ.");
    }
    return data;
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
  if (!expectedToken) return res.status(503).json({ error: "Máy chủ chưa cấu hình UB_ACCESS_TOKEN.", requestId });
  if (!sameSecret(suppliedToken, expectedToken)) return res.status(401).json({ error: "Mã truy cập backend không hợp lệ.", requestId });

  const redisUrl = String(process.env.UPSTASH_REDIS_REST_URL || "").replace(/\/+$/, "");
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return res.status(503).json({ error: "Máy chủ chưa cấu hình kho đồng bộ Upstash.", requestId });
  try {
    if (new URL(redisUrl).protocol !== "https:") throw Error("Redis REST phải dùng HTTPS.");
  } catch (_) {
    return res.status(503).json({ error: "Địa chỉ kho đồng bộ không hợp lệ.", requestId });
  }

  let body;
  try { body = parseBody(req); }
  catch (error) { return res.status(400).json({ error: error.message, requestId }); }

  const syncId = String(body.syncId || "");
  if (!/^[a-f0-9]{64}$/i.test(syncId)) return res.status(400).json({ error: "Mã vùng đồng bộ không hợp lệ.", requestId });
  const namespace = createHash("sha256").update(syncId).digest("hex");
  const key = "universal-brain:sync:v1:" + namespace;
  const bucket = Math.floor(Date.now() / 60000);
  const rateKey = "universal-brain:sync-rate:" + namespace + ":" +
    createHash("sha256").update(clientAddress(req)).digest("hex").slice(0, 20) + ":" + bucket;

  try {
    const max = Math.min(120, Math.max(1, Number.parseInt(process.env.UB_SYNC_RATE_LIMIT_MAX || "40", 10) || 40));
    const rate = await redisCommands(redisUrl, redisToken, [["INCR", rateKey], ["EXPIRE", rateKey, 120]]);
    const count = Number(rate[0] && rate[0].result);
    if (!Number.isFinite(count)) throw Error("Bộ đếm giới hạn đồng bộ không hợp lệ.");
    if (count > max) return res.status(429).json({ error: "Đã vượt giới hạn đồng bộ tạm thời.", requestId });

    if (body.action === "get") {
      const result = await redisCommands(redisUrl, redisToken, [["GET", key]]);
      const raw = result[0] && result[0].result;
      if (raw === null || raw === undefined) return res.status(200).json({ version: 0, payload: null, requestId });
      let snapshot;
      try { snapshot = JSON.parse(raw); } catch (_) { throw Error("Bản đồng bộ trên máy chủ bị hỏng định dạng."); }
      if (!snapshot || !Number.isInteger(snapshot.version) || !snapshot.payload || snapshot.payload.encrypted !== true) {
        throw Error("Bản đồng bộ trên máy chủ không hợp lệ.");
      }
      return res.status(200).json({ version: snapshot.version, updatedAt: snapshot.updatedAt || null, payload: snapshot.payload, requestId });
    }

    if (body.action === "put") {
      const expectedVersion = Number(body.expectedVersion);
      if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
        return res.status(400).json({ error: "expectedVersion không hợp lệ.", requestId });
      }
      const payload = body.payload;
      if (!payload || typeof payload !== "object" || payload.encrypted !== true ||
          !payload.encryption || payload.encryption.algorithm !== "AES-256-GCM" ||
          payload.encryption.kdf !== "PBKDF2-SHA-256" ||
          !Number.isInteger(Number(payload.encryption.iterations)) ||
          Number(payload.encryption.iterations) < 100000 || Number(payload.encryption.iterations) > 600000 ||
          !/^[0-9a-f]{32}$/i.test(String(payload.encryption.salt || "")) ||
          !/^[0-9a-f]{24}$/i.test(String(payload.encryption.iv || "")) ||
          typeof payload.ciphertext !== "string" ||
          payload.ciphertext.length < 32 || payload.ciphertext.length > MAX_CIPHERTEXT_CHARS ||
          payload.ciphertext.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(payload.ciphertext)) {
        return res.status(400).json({ error: "Máy chủ chỉ nhận snapshot AES-256-GCM hợp lệ.", requestId });
      }
      const snapshot = JSON.stringify({ version: expectedVersion + 1, updatedAt: Date.now(), payload });
      if (Buffer.byteLength(snapshot, "utf8") > MAX_BODY_BYTES) {
        return res.status(413).json({ error: "Snapshot mã hóa vượt giới hạn 4 MB.", requestId });
      }
      const result = await redisCommands(redisUrl, redisToken, [[
        "EVAL", CAS_SCRIPT, "1", key, String(expectedVersion), snapshot
      ]]);
      const nextVersion = Number(result[0] && result[0].result);
      if (!Number.isFinite(nextVersion)) throw Error("Không xác định được phiên bản đồng bộ.");
      if (nextVersion < 0) return res.status(409).json({ error: "Có thiết bị khác vừa đồng bộ; cần tải bản mới và hợp nhất lại.", currentVersion: -nextVersion - 1, requestId });
      return res.status(200).json({ version: nextVersion, requestId });
    }

    return res.status(400).json({ error: "action chỉ nhận get hoặc put.", requestId });
  } catch (error) {
    return res.status(503).json({
      error: error && error.name === "AbortError" ? "Kho đồng bộ phản hồi quá thời hạn." : "Không thể truy cập kho đồng bộ: " + String(error.message || error).slice(0, 250),
      requestId
    });
  }
};
