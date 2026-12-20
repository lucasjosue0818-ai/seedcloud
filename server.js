require("dotenv").config();
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const UPLOAD_DIR = path.join(__dirname, "uploads");
const DATA_DIR = path.join(__dirname, "data");
const VIDEOS_DIR = path.join(DATA_DIR, "videos");
const STATE_FILE = path.join(DATA_DIR, "store.json");

for (const dir of [UPLOAD_DIR, DATA_DIR, VIDEOS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

app.use(express.json({ limit: "25mb" }));
app.use(express.static(__dirname));
app.use("/uploads", express.static(UPLOAD_DIR));

const BEATAPI_CREATE_URL = "https://api.beatapi.io/v1/videos/tasks";
const BEATAPI_TASK_BASE_URL = "https://api.beatapi.io/v1/tasks";

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "lucasjosue0818@gmail.com")
  .trim()
  .toLowerCase();

const SUPPORT_EMAIL = (process.env.SUPPORT_EMAIL || "seedcloud366@gmail.com")
  .trim()
  .toLowerCase();

// Pasarela en proceso de afiliación AZUL
const PAYMENT_GATEWAY_PROVIDER = (process.env.PAYMENT_GATEWAY_PROVIDER || "azul")
  .trim()
  .toLowerCase();
const PAYMENTS_ENABLED = false;
const PAYPAL_ENV = String(process.env.PAYPAL_ENV || "sandbox")
  .trim()
  .toLowerCase();

const BONUS_PER_PURCHASE = 100;
const BASE_PROFIT_8S = 402.3;

// Catálogo exacto de los 7 modelos Seedance
const SEEDANCE_MODELS_CATALOG = [
  {
    id: "seedance-2.5",
    apiModel: "seedance-2.5",
    name: "Seedance 2.5",
    minSec: 4,
    maxSec: 30,
    defaultSec: 8,
    supportsV2V: true,
    resolutions: [
      { value: "480p", provider8s: 774.512, profit8s: BASE_PROFIT_8S + 8.0 },
      { value: "720p", provider8s: 1563.3, profit8s: BASE_PROFIT_8S + 10.0 },
      { value: "1080p", provider8s: 3869.168, profit8s: BASE_PROFIT_8S + 12.0 },
      { value: "4K", provider8s: 6612.759, profit8s: BASE_PROFIT_8S + 14.0 }
    ]
  },
  {
    id: "seedance-2.5-flash",
    apiModel: "seedance-2.5-flash",
    name: "Seedance 2.5 Flash",
    minSec: 4,
    maxSec: 30,
    defaultSec: 8,
    supportsV2V: true,
    resolutions: [
      { value: "480p", provider8s: 477.7, profit8s: BASE_PROFIT_8S, fixed8s: 880 },
      { value: "720p", provider8s: 1027.311, profit8s: BASE_PROFIT_8S + 2.0 }
    ]
  },
  {
    id: "seedance-2.6",
    apiModel: "seedance-2.6",
    name: "Seedance 2.6",
    minSec: 4,
    maxSec: 30,
    defaultSec: 8,
    supportsV2V: true,
    resolutions: [
      { value: "720p", provider8s: 1570.248, profit8s: BASE_PROFIT_8S + 16.0 },
      { value: "1080p", provider8s: 3876.984, profit8s: BASE_PROFIT_8S + 18.0 },
      { value: "4K", provider8s: 6253.2, profit8s: BASE_PROFIT_8S + 20.0 }
    ]
  },
  {
    id: "seedance-2.6-flash",
    apiModel: "seedance-2.6-flash",
    name: "Seedance 2.6 Flash",
    minSec: 4,
    maxSec: 30,
    defaultSec: 8,
    supportsV2V: true,
    resolutions: [
      { value: "720p", provider8s: 1028.304, profit8s: BASE_PROFIT_8S + 4.0 },
      { value: "1080p", provider8s: 2563.812, profit8s: BASE_PROFIT_8S + 6.0 }
    ]
  },
  {
    id: "seedance-2.0",
    apiModel: "seedance-2.0",
    name: "Seedance 2.0",
    minSec: 4,
    maxSec: 15,
    defaultSec: 8,
    supportsV2V: true,
    resolutions: [
      { value: "480p", provider8s: 508.965, profit8s: BASE_PROFIT_8S },
      { value: "720p", provider8s: 1027.311, profit8s: BASE_PROFIT_8S },
      { value: "1080p", provider8s: 2562.695, profit8s: BASE_PROFIT_8S },
      { value: "4K", provider8s: 5225.889, profit8s: BASE_PROFIT_8S }
    ]
  },
  {
    id: "seedance-2.0-fast",
    apiModel: "seedance-2.0-fast",
    name: "Seedance 2.0 Fast",
    minSec: 4,
    maxSec: 15,
    defaultSec: 6,
    supportsV2V: true,
    resolutions: [
      { value: "480p", provider8s: 409.385, profit8s: BASE_PROFIT_8S },
      { value: "720p", provider8s: 826.316, profit8s: BASE_PROFIT_8S }
    ]
  },
  {
    id: "seedance-2.0-mini",
    apiModel: "seedance-2.0-mini",
    name: "Seedance 2.0 Mini",
    minSec: 4,
    maxSec: 15,
    defaultSec: 6,
    supportsV2V: true,
    resolutions: [
      { value: "480p", provider8s: 135.995, profit8s: BASE_PROFIT_8S },
      { value: "720p", provider8s: 287.99, profit8s: BASE_PROFIT_8S }
    ]
  }
];

const FLASH_MODEL_ID = process.env.BEATAPI_FLASH_MODEL || "seedance-2.5-flash";

// Referencia informativa por segundo para /api/account
const CREDIT_RATE_PER_SECOND = {
  "480p": 110,
  "720p": 195,
  "1080p": 488,
  "4K": 832
};

const ADMIN_RATE_PER_SECOND = {
  "480p": 17,
  "720p": 36,
  "1080p": 320,
  "4K": 653
};

// Todos los planes activos (cuadrícula 3x2)
const SIX_PLANS = [
  { id: "plan-10", name: "Plan $10", priceUsd: 10, baseCredits: 10000, bonusCredits: BONUS_PER_PURCHASE, tier: "Inicio", active: true },
  { id: "plan-15", name: "Plan $15", priceUsd: 15, baseCredits: 16000, bonusCredits: BONUS_PER_PURCHASE, tier: "Impulso", active: true },
  { id: "plan-20", name: "Plan $20", priceUsd: 20, baseCredits: 21500, bonusCredits: BONUS_PER_PURCHASE, tier: "Creador", active: true },
  { id: "plan-50", name: "Plan $50", priceUsd: 50, baseCredits: 57000, bonusCredits: BONUS_PER_PURCHASE, tier: "Estudio", active: true },
  { id: "plan-75", name: "Plan $75", priceUsd: 75, baseCredits: 88500, bonusCredits: BONUS_PER_PURCHASE, tier: "Avanzado", active: true },
  { id: "plan-100", name: "Plan $100", priceUsd: 100, baseCredits: 120000, bonusCredits: BONUS_PER_PURCHASE, tier: "Productora", active: true }
];

// Todos los paquetes activos ($5 a $500)
const CUSTOM_PACKAGE_CREDITS = {
  5: { baseCredits: 4000, tier: "Entrada" },
  10: { baseCredits: 10000, tier: "Salto Pro" },
  15: { baseCredits: 16000, tier: "Acelerón" },
  20: { baseCredits: 21500, tier: "Favorito" },
  25: { baseCredits: 26500, tier: "Creador" },
  30: { baseCredits: 32500, tier: "Crecimiento" },
  35: { baseCredits: 38500, tier: "Crecimiento" },
  40: { baseCredits: 44800, tier: "Estudio" },
  50: { baseCredits: 57000, tier: "Estudio" },
  60: { baseCredits: 69600, tier: "Estudio" },
  75: { baseCredits: 88500, tier: "Avanzado" },
  100: { baseCredits: 120000, tier: "Premium" },
  125: { baseCredits: 152500, tier: "Premium" },
  150: { baseCredits: 186000, tier: "Elite" },
  200: { baseCredits: 252000, tier: "Elite" },
  250: { baseCredits: 320000, tier: "Elite" },
  300: { baseCredits: 390000, tier: "Titán" },
  400: { baseCredits: 530000, tier: "Titán" },
  500: { baseCredits: 675000, tier: "Titán" }
};

const CREDIT_PACKAGES = Object.entries(CUSTOM_PACKAGE_CREDITS).map(([priceStr, cfg]) => {
  const priceUsd = Number(priceStr);
  return {
    id: `pkg-${priceUsd}`,
    name: `Paquete $${priceUsd}`,
    priceUsd,
    baseCredits: cfg.baseCredits,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: cfg.tier,
    active: true
  };
});

const ACTIVE_COUPONS = {
  SEED10: { code: "SEED10", discountPercent: 10, extraBonusCredits: 250, description: "10% de descuento + 250 créditos extra", active: true },
  VIP15: { code: "VIP15", discountPercent: 15, extraBonusCredits: 500, description: "15% de descuento + 500 créditos extra", active: true },
  CREATOR20: { code: "CREATOR20", discountPercent: 20, extraBonusCredits: 1000, description: "20% de descuento + 1,000 créditos extra", active: true },
  BONUS500: { code: "BONUS500", discountPercent: 0, extraBonusCredits: 500, description: "Sin descuento en precio + 500 créditos extra", active: true }
};

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isAdminEmail(email) {
  return Boolean(ADMIN_EMAIL && normalizeEmail(email) === ADMIN_EMAIL);
}

function syncExclusiveAdminState(user) {
  if (!user) return false;
  const exclusive = isAdminEmail(user.email);
  user.isAdmin = exclusive;
  if (exclusive && (!user.activePlan || user.activePlan === "Sin plan")) {
    user.activePlan = "Admin Proveedor";
  }
  if (!Array.isArray(user.scenes)) user.scenes = [];
  if (!Array.isArray(user.purchases)) user.purchases = [];
  return exclusive;
}

function hashPassword(password, salt) {
  const actualSalt = salt || crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(String(password), actualSalt, 64).toString("hex");
  return `${actualSalt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(":")) return false;
  const [salt, originalHex] = storedHash.split(":");
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(originalHex, "hex");
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

function createDefaultStore() {
  const adminSalt = crypto.randomBytes(16).toString("hex");
  const adminId = "usr_admin";
  return {
    users: {
      [adminId]: {
        id: adminId,
        email: ADMIN_EMAIL,
        passwordHash: hashPassword("SeedAdmin2026!", adminSalt),
        isAdmin: true,
        appName: "SeedCloud",
        credits: 500000,
        activePlan: "Admin Proveedor",
        purchases: [],
        scenes: []
      }
    },
    sessions: {},
    jobs: {},
    pendingOrders: {},
    refundRequests: []
  };
}

function saveStore(store) {
  const tmpFile = `${STATE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), "utf8");
  fs.renameSync(tmpFile, STATE_FILE);
}

function loadStore() {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      const initial = createDefaultStore();
      saveStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STATE_FILE, "utf8");
    const parsed = JSON.parse(raw);
    const base = createDefaultStore();
    const store = {
      users: parsed.users && Object.keys(parsed.users).length ? parsed.users : base.users,
      sessions: parsed.sessions || {},
      jobs: parsed.jobs || {},
      pendingOrders: parsed.pendingOrders || {},
      refundRequests: Array.isArray(parsed.refundRequests) ? parsed.refundRequests : []
    };

    let adminFound = false;
    for (const u of Object.values(store.users)) {
      if (syncExclusiveAdminState(u)) adminFound = true;
    }
    if (!adminFound) {
      store.users[base.users.usr_admin.id] = base.users.usr_admin;
    }
    return store;
  } catch (err) {
    return createDefaultStore();
  }
}

function findUserByEmail(store, email) {
  const target = normalizeEmail(email);
  if (!target) return null;
  for (const u of Object.values(store.users)) {
    if (normalizeEmail(u.email) === target) return u;
  }
  return null;
}

function getAuthenticatedUser(store, req) {
  const authHeader = req.headers.authorization || "";
  const bearerToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
  const token =
    bearerToken ||
    req.headers["x-session-token"] ||
    (req.body && req.body.sessionToken) ||
    req.query.sessionToken ||
    "";

  if (!token || !store.sessions[token]) return null;
  const sess = store.sessions[token];
  const user = store.users[sess.userId];
  if (!user) return null;

  syncExclusiveAdminState(user);
  return user;
}

function sanitizeUser(user) {
  if (!user) return null;
  const exclusiveAdmin = isAdminEmail(user.email);
  return {
    id: user.id,
    email: user.email,
    isAdmin: exclusiveAdmin,
    billingMode: exclusiveAdmin ? "provider" : "client",
    appName: user.appName || "SeedCloud",
    credits: Number(user.credits) || 0,
    activePlan: user.activePlan || (exclusiveAdmin ? "Admin Proveedor" : "Sin plan"),
    purchases: user.purchases || [],
    scenes: user.scenes || []
  };
}

function resolveCoupon(couponCode) {
  const cleanCode = String(couponCode || "").trim().toUpperCase();
  if (!cleanCode) return null;
  const coupon = ACTIVE_COUPONS[cleanCode];
  if (!coupon || !coupon.active) return null;
  return coupon;
}

function findCatalogItem(itemType, itemId) {
  if (itemType === "plan") {
    return SIX_PLANS.find((p) => p.id === itemId && p.active !== false) || null;
  }
  return CREDIT_PACKAGES.find((pkg) => pkg.id === itemId && pkg.active !== false) || null;
}

function computePricingSummary(item, couponCode) {
  const coupon = resolveCoupon(couponCode);
  const originalPriceUsd = Number(item.priceUsd) || 0;
  const discountPercent = coupon ? Number(coupon.discountPercent) || 0 : 0;
  const discountedPrice = Number((originalPriceUsd * (1 - discountPercent / 100)).toFixed(2));
  const finalPriceUsd = Math.max(0.5, discountedPrice);
  const baseCredits = Number(item.baseCredits) || 0;
  const bonusCredits =
    (Number(item.bonusCredits) || BONUS_PER_PURCHASE) +
    (coupon ? Number(coupon.extraBonusCredits) || 0 : 0);
  const totalCredits = baseCredits + bonusCredits;

  return { item, coupon, originalPriceUsd, finalPriceUsd, baseCredits, bonusCredits, totalCredits };
}

async function sendSupportEmail({ fromEmail, subject, message, meta }) {
  const resendApiKey = String(process.env.RESEND_API_KEY || "").trim();
  const fromAddress = String(process.env.MAIL_FROM || "SeedCloud <onboarding@resend.dev>").trim();

  const textBody = [
    `De: ${fromEmail}`,
    `Asunto: ${subject}`,
    meta ? `Metadata: ${JSON.stringify(meta)}` : "",
    "",
    message
  ].filter(Boolean).join("\n");

  if (resendApiKey) {
    const resp = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [SUPPORT_EMAIL],
        reply_to: fromEmail,
        subject: `[SeedCloud] ${subject}`,
        text: textBody
      })
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      throw new Error(data.message || "Error enviando correo vía Resend.");
    }
    return { delivered: true, provider: "resend", id: data.id || null };
  }

  return { delivered: false, reason: "MAIL_NOT_CONFIGURED" };
}

function resolveModelAndResolution(requestedModel, requestedModelId, requestedResolution, requestedDuration) {
  const candidate = String(requestedModel || requestedModelId || "").trim().toLowerCase();
  const modelObj =
    SEEDANCE_MODELS_CATALOG.find((m) => m.id === candidate || m.apiModel === candidate) ||
    SEEDANCE_MODELS_CATALOG[0];

  const cleanRes = String(requestedResolution || "").trim();
  const resObj =
    modelObj.resolutions.find((r) => r.value.toLowerCase() === cleanRes.toLowerCase()) ||
    modelObj.resolutions[0];

  const rawDur = Number(requestedDuration);
  const safeDuration = Number.isFinite(rawDur)
    ? Math.min(modelObj.maxSec, Math.max(modelObj.minSec, Math.round(rawDur)))
    : modelObj.defaultSec;

  return { modelObj, resObj, safeDuration };
}

function calculateVideoCredits(modelObj, resObj, durationSec, isAdmin = false) {
  const sec = Number(durationSec) || modelObj.defaultSec || 8;
  if (isAdmin) {
    return Math.max(1, Math.round((resObj.provider8s / 8) * sec));
  }
  const base8s = Number.isFinite(resObj.fixed8s)
    ? resObj.fixed8s
    : resObj.provider8s + resObj.profit8s;
  return Math.max(1, Math.round((base8s / 8) * sec));
}

function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) return process.env.PUBLIC_BASE_URL.replace(/\/+$/, "");
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.get("host") || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function pickUrlFromValue(val) {
  if (!val) return null;
  if (typeof val === "string") {
    const trimmed = val.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : null;
  }
  if (Array.isArray(val)) {
    for (const item of val) {
      const found = pickUrlFromValue(item);
      if (found) return found;
    }
    return null;
  }
  if (typeof val === "object") {
    const priorityKeys = [
      "video_url", "videoUrl", "media_url", "mediaUrl", "result_url", "resultUrl",
      "output_url", "outputUrl", "download_url", "downloadUrl", "stream_url", "streamUrl",
      "media", "video", "result", "url", "src"
    ];
    for (const key of priorityKeys) {
      if (val[key] !== undefined && val[key] !== null) {
        const found = pickUrlFromValue(val[key]);
        if (found) return found;
      }
    }
  }
  return null;
}

function extractVideoUrl(dataObj) {
  if (!dataObj || typeof dataObj !== "object") return null;
  const d = dataObj.data && typeof dataObj.data === "object" ? dataObj.data : dataObj;
  const out =
    (d.output && typeof d.output === "object" ? d.output : null) ||
    (dataObj.output && typeof dataObj.output === "object" ? dataObj.output : null);
  return (
    pickUrlFromValue(out) || pickUrlFromValue(d.videos) || pickUrlFromValue(d.output) ||
    pickUrlFromValue(d.result) || pickUrlFromValue(d.video) || pickUrlFromValue(d.media) ||
    pickUrlFromValue(d.media_url) || pickUrlFromValue(d.video_url) || pickUrlFromValue(d.result_url) ||
    pickUrlFromValue(d.output_url) || pickUrlFromValue(d.url) || pickUrlFromValue(dataObj) || null
  );
}

function extractRawStatus(dataObj, currentObj) {
  const sources = [currentObj, dataObj && dataObj.data, dataObj];
  for (const src of sources) {
    if (!src || typeof src !== "object") continue;
    const candidate = src.status || src.state || src.task_status || src.job_status || src.phase || "";
    if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
  }
  return "";
}

function normalizeJobStatus(rawStatus, hasVideoUrl) {
  const s = String(rawStatus || "").toLowerCase();
  if (hasVideoUrl || ["completed", "succeeded", "success", "done", "finished", "complete"].includes(s)) {
    return "completed";
  }
  if (["failed", "error", "cancelled", "canceled", "fail"].includes(s)) return "failed";
  if (["running", "processing", "in_progress", "generating", "active"].includes(s)) return "processing";
  return "queued";
}

function getCachedVideoPath(jobId) {
  const safeId = String(jobId || "").replace(/[^a-zA-Z0-9_-]/g, "");
  if (!safeId) return null;
  return path.join(VIDEOS_DIR, `${safeId}.mp4`);
}

function buildProxyVideoUrl(req, jobId) {
  return `${getPublicBaseUrl(req)}/api/video-stream/${encodeURIComponent(jobId)}`;
}

async function cacheRemoteVideoToDisk(jobId, sourceUrl) {
  const cachedPath = getCachedVideoPath(jobId);
  if (!cachedPath || !sourceUrl || !/^https?:\/\//i.test(sourceUrl)) return null;

  if (fs.existsSync(cachedPath) && fs.statSync(cachedPath).size > 1024) {
    return cachedPath;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const resp = await fetch(sourceUrl, { signal: controller.signal });
    if (!resp.ok) return null;
    const arrBuf = await resp.arrayBuffer();
    const buf = Buffer.from(arrBuf);
    if (buf.length < 1024) return null;
    const tmpPath = `${cachedPath}.tmp`;
    fs.writeFileSync(tmpPath, buf);
    fs.renameSync(tmpPath, cachedPath);
    return cachedPath;
  } catch (_) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

// Endpoint de streaming/proxy con soporte Range para que el video cargue directo en la pantalla
app.get("/api/video-stream/:jobId", async (req, res) => {
  try {
    const { jobId } = req.params;
    const store = loadStore();
    const job = store.jobs[jobId];
    const sourceUrl = job && (job.sourceVideoUrl || job.videoUrl);

    let localFile = getCachedVideoPath(jobId);
    const hasLocal = localFile && fs.existsSync(localFile) && fs.statSync(localFile).size > 1024;

    if (!hasLocal && sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
      await cacheRemoteVideoToDisk(jobId, sourceUrl);
    }

    if (localFile && fs.existsSync(localFile) && fs.statSync(localFile).size > 1024) {
      const stat = fs.statSync(localFile);
      const total = stat.size;
      const range = req.headers.range;
      res.setHeader("Accept-Ranges", "bytes");
      res.setHeader("Content-Type", "video/mp4");
      res.setHeader("Cache-Control", "public, max-age=3600");

      if (range) {
        const parts = range.replace(/bytes=/, "").split("-");
        const start = parseInt(parts[0], 10);
        const end = parts[1] ? parseInt(parts[1], 10) : total - 1;
        if (Number.isNaN(start) || start >= total || end >= total || start > end) {
          res.status(416).setHeader("Content-Range", `bytes */${total}`).end();
          return;
        }
        const chunkSize = end - start + 1;
        res.status(206);
        res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
        res.setHeader("Content-Length", chunkSize);
        fs.createReadStream(localFile, { start, end }).pipe(res);
        return;
      }

      res.setHeader("Content-Length", total);
      fs.createReadStream(localFile).pipe(res);
      return;
    }

    if (sourceUrl && /^https?:\/\//i.test(sourceUrl)) {
      const upstream = await fetch(sourceUrl);
      if (upstream.ok && upstream.body) {
        res.status(200);
        res.setHeader("Content-Type", upstream.headers.get("content-type") || "video/mp4");
        const len = upstream.headers.get("content-length");
        if (len) res.setHeader("Content-Length", len);
        const reader = upstream.body.getReader();
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          res.write(Buffer.from(value));
        }
        res.end();
        return;
      }
      return res.redirect(sourceUrl);
    }

    return res.status(404).json({ error: "Video no disponible todavía." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error reproduciendo el video." });
  }
});

app.post("/api/auth/register", (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  const cleanPassword = String(password || "");

  if (!cleanEmail || !cleanEmail.includes("@")) {
    return res.status(400).json({ error: "Ingresa un correo electrónico válido." });
  }
  if (cleanPassword.length < 6) {
    return res.status(400).json({ error: "La contraseña debe tener al menos 6 caracteres." });
  }

  const store = loadStore();
  if (findUserByEmail(store, cleanEmail)) {
    return res.status(409).json({ error: "Ese correo ya está registrado. Inicia sesión." });
  }

  const adminFlag = isAdminEmail(cleanEmail);
  const newUser = {
    id: `usr_${crypto.randomBytes(6).toString("hex")}`,
    email: cleanEmail,
    passwordHash: hashPassword(cleanPassword),
    isAdmin: adminFlag,
    appName: "SeedCloud",
    credits: adminFlag ? 500000 : 0,
    activePlan: adminFlag ? "Admin Proveedor" : "Sin plan",
    purchases: [],
    scenes: []
  };

  store.users[newUser.id] = newUser;
  const token = crypto.randomBytes(24).toString("hex");
  store.sessions[token] = { userId: newUser.id, createdAt: new Date().toISOString() };
  saveStore(store);

  return res.json({ success: true, sessionToken: token, user: sanitizeUser(newUser) });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = normalizeEmail(email);
  const cleanPassword = String(password || "");

  if (!cleanEmail || !cleanPassword) {
    return res.status(400).json({ error: "Ingresa tu correo y contraseña." });
  }

  const store = loadStore();
  const user = findUserByEmail(store, cleanEmail);
  if (!user || !verifyPassword(cleanPassword, user.passwordHash)) {
    return res.status(401).json({ error: "Correo o contraseña incorrectos." });
  }

  syncExclusiveAdminState(user);
  const token = crypto.randomBytes(24).toString("hex");
  store.sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
  saveStore(store);

  return res.json({ success: true, sessionToken: token, user: sanitizeUser(user) });
});

app.post("/api/upload-image", (req, res) => {
  try {
    const { imageData, fileName } = req.body || {};
    if (!imageData || typeof imageData !== "string") {
      return res.status(400).json({ error: "No se recibió ninguna imagen válida." });
    }

    let mimeExt = "png";
    let base64Part = imageData.trim();
    const match = base64Part.match(/^data:image\/([a-zA-Z0-9+.-]+);base64,(.+)$/);
    if (match) {
      const rawExt = match[1].toLowerCase();
      mimeExt = rawExt === "jpeg" ? "jpg" : rawExt.replace(/[^a-z0-9]/g, "") || "png";
      base64Part = match[2];
    } else if (typeof fileName === "string" && fileName.includes(".")) {
      const extFromName = fileName.split(".").pop().toLowerCase().replace(/[^a-z0-9]/g, "");
      if (extFromName) mimeExt = extFromName;
    }

    const buffer = Buffer.from(base64Part, "base64");
    if (!buffer.length || buffer.length > 15 * 1024 * 1024) {
      return res.status(400).json({ error: "La imagen está vacía o supera el límite de 15 MB." });
    }

    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${mimeExt}`;
    fs.writeFileSync(path.join(UPLOAD_DIR, uniqueName), buffer);

    const fileUrl = `${getPublicBaseUrl(req)}/uploads/${uniqueName}`;
    return res.json({ success: true, url: fileUrl, imageUrl: fileUrl, path: `/uploads/${uniqueName}`, fileName: uniqueName });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error al guardar la imagen." });
  }
});

app.get("/api/account", (req, res) => {
  const store = loadStore();
  const user = getAuthenticatedUser(store, req);
  const exclusiveAdmin = Boolean(user && isAdminEmail(user.email));

  return res.json({
    authenticated: Boolean(user),
    adminEmail: ADMIN_EMAIL,
    defaultModel: FLASH_MODEL_ID,
    models: SEEDANCE_MODELS_CATALOG,
    paymentGateway: PAYMENT_GATEWAY_PROVIDER,
    paymentsEnabled: PAYMENTS_ENABLED,
    paypalConfigured: false,
    paypalClientId: "",
    paypalEnv: PAYPAL_ENV,
    user: user ? sanitizeUser(user) : null,
    scenes: user ? user.scenes : [],
    bonusPerPurchase: BONUS_PER_PURCHASE,
    plans: SIX_PLANS.map((p) => ({ ...p, totalCredits: p.baseCredits + p.bonusCredits })),
    packages: CREDIT_PACKAGES.map((pkg) => ({ ...pkg, totalCredits: pkg.baseCredits + pkg.bonusCredits })),
    coupons: Object.values(ACTIVE_COUPONS),
    ratesPerSecond: CREDIT_RATE_PER_SECOND,
    adminRatesPerSecond: ADMIN_RATE_PER_SECOND,
    activeRatesPerSecond: exclusiveAdmin ? ADMIN_RATE_PER_SECOND : CREDIT_RATE_PER_SECOND
  });
});

app.post("/api/contact", async (req, res) => {
  try {
    const { fromEmail, subject, message } = req.body || {};
    const cleanFrom = normalizeEmail(fromEmail);
    const cleanSubject = String(subject || "").trim();
    const cleanMessage = String(message || "").trim();

    if (!cleanFrom || !cleanFrom.includes("@")) {
      return res.status(400).json({ error: "Ingresa un correo válido para responderte." });
    }
    if (!cleanSubject || !cleanMessage) {
      return res.status(400).json({ error: "Completa el asunto y el mensaje." });
    }

    const result = await sendSupportEmail({
      fromEmail: cleanFrom,
      subject: cleanSubject,
      message: cleanMessage
    });

    if (!result.delivered) {
      return res.status(501).json({
        error: "Envío automático no configurado en el servidor.",
        fallback: "mailto"
      });
    }

    return res.json({ success: true, message: "Mensaje enviado correctamente." });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error al enviar el mensaje." });
  }
});

app.post("/api/refund-requests", async (req, res) => {
  try {
    const store = loadStore();
    const user = getAuthenticatedUser(store, req);
    const { txId, date, reason, argument, evidence } = req.body || {};

    const cleanTxId = String(txId || "").trim();
    const cleanDate = String(date || "").trim();
    const cleanReason = String(reason || "").trim();
    const cleanArgument = String(argument || "").trim();
    const cleanEvidence = String(evidence || "").trim();

    if (!cleanTxId || !cleanDate || !cleanReason || cleanArgument.length < 100) {
      return res.status(400).json({
        error: "Completa todos los campos obligatorios y una argumentación de al menos 100 caracteres."
      });
    }

    const folio = `RFD-${Date.now().toString().slice(-6)}`;
    const record = {
      folio,
      userId: user ? user.id : null,
      userEmail: user ? user.email : null,
      txId: cleanTxId,
      date: cleanDate,
      reason: cleanReason,
      argument: cleanArgument,
      evidence: cleanEvidence,
      status: "En revisión",
      createdAt: new Date().toISOString()
    };

    store.refundRequests.push(record);
    saveStore(store);

    await sendSupportEmail({
      fromEmail: user?.email || SUPPORT_EMAIL,
      subject: `Solicitud de reembolso ${folio}`,
      message: `Folio: ${folio}\nTransacción: ${cleanTxId}\nFecha: ${cleanDate}\nMotivo: ${cleanReason}\nEvidencia: ${cleanEvidence || "N/A"}\n\n${cleanArgument}`
    }).catch(() => {});

    return res.json({ success: true, request: record });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error registrando solicitud de reembolso." });
  }
});

app.get("/api/refund-requests", (req, res) => {
  const store = loadStore();
  const user = getAuthenticatedUser(store, req);
  if (!user) return res.status(401).json({ error: "Inicia sesión para consultar tus solicitudes." });

  const items = isAdminEmail(user.email)
    ? store.refundRequests
    : store.refundRequests.filter((r) => r.userId === user.id);

  return res.json({ success: true, requests: items });
});

app.post("/api/coupons/validate", (req, res) => {
  const { code, itemType, itemId } = req.body || {};
  const coupon = resolveCoupon(code);
  if (!coupon) return res.status(404).json({ error: "Cupón no válido o inactivo." });

  const item = itemId ? findCatalogItem(itemType || "package", itemId) : null;
  const pricing = item ? computePricingSummary(item, coupon.code) : null;
  return res.json({ success: true, coupon, pricing });
});

app.post("/api/paypal/create-order", (req, res) => {
  return res.status(503).json({
    error: "PayPal está deshabilitado. Pasarela en proceso de afiliación AZUL."
  });
});

app.post("/api/paypal/capture-order", (req, res) => {
  return res.status(503).json({
    error: "PayPal está deshabilitado. Pasarela en proceso de afiliación AZUL."
  });
});

app.delete("/api/scenes/:jobId", (req, res) => {
  const { jobId } = req.params;
  const store = loadStore();
  const user = getAuthenticatedUser(store, req);
  if (!user) return res.status(401).json({ error: "Inicia sesión para gestionar tus proyectos." });

  user.scenes = user.scenes.filter((s) => s.jobId !== jobId);
  if (store.jobs[jobId] && store.jobs[jobId].userId === user.id) delete store.jobs[jobId];
  const cachedFile = getCachedVideoPath(jobId);
  if (cachedFile && fs.existsSync(cachedFile)) {
    try { fs.unlinkSync(cachedFile); } catch (_) {}
  }
  saveStore(store);

  return res.json({ success: true, scenes: user.scenes });
});

app.post("/api/buy-package", async (req, res) => {
  return res.status(503).json({
    error: "Cobros deshabilitados temporalmente mientras se completa la afiliación AZUL. El bono de +100 créditos se mantiene incluido."
  });
});

app.post("/api/subscribe-plan", async (req, res) => {
  return res.status(503).json({
    error: "Suscripciones deshabilitadas temporalmente mientras se completa la afiliación AZUL. El bono de +100 créditos se mantiene incluido."
  });
});

app.post("/api/generate-video", async (req, res) => {
  try {
    const apiKey = process.env.BEATAPI_API_KEY || process.env.VIDEO_PROVIDER_API_KEY;
    if (!apiKey) return res.status(400).json({ error: "Falta configurar BEATAPI_API_KEY en tu archivo .env" });

    const store = loadStore();
    const user = getAuthenticatedUser(store, req);
    if (!user) return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña para generar videos." });

    const isAdmin = syncExclusiveAdminState(user);
    const { prompt, model, modelId, modelName, resolution, duration, aspectRatio, characters, sceneType } = req.body || {};
    const cleanRawPrompt = String(prompt || "").trim();
    if (!cleanRawPrompt) return res.status(400).json({ error: "Escribe el guion o prompt para generar la escena." });

    const { modelObj, resObj, safeDuration } = resolveModelAndResolution(model, modelId, resolution, duration);
    const safeResolution = resObj.value;
    const safeAspectRatio = aspectRatio || "9:16";
    const requiredCredits = calculateVideoCredits(modelObj, resObj, safeDuration, isAdmin);

    if (user.credits < requiredCredits) {
      return res.status(402).json({
        error: `Créditos insuficientes. Esta escena cuesta ${requiredCredits.toLocaleString()} créditos y tienes ${user.credits.toLocaleString()}.`,
        requiredCredits,
        currentCredits: user.credits
      });
    }

    let enrichedPrompt = cleanRawPrompt.replace(/--ar\s+\S+/gi, "").replace(/--v\s+\S+/gi, "").trim();
    if (sceneType === "web-scene") {
      enrichedPrompt += " High-impact commercial web scene, clean framing, smooth camera motion.";
    }

    const lowerPrompt = enrichedPrompt.toLowerCase();
    const referenceImages = [];
    const referenceNotes = [];

    if (Array.isArray(characters)) {
      for (const char of characters) {
        const cleanTag = typeof char.tag === "string" ? char.tag.trim() : "";
        if (!cleanTag || !lowerPrompt.includes(cleanTag.toLowerCase())) continue;
        const cleanUrl = typeof char.imageUrl === "string" ? char.imageUrl.trim() : "";
        if (/^https?:\/\//i.test(cleanUrl) && referenceImages.length < 30) {
          referenceImages.push(cleanUrl);
          referenceNotes.push(`Reference image #${referenceImages.length} (${cleanTag})`);
        }
      }
    }

    if (referenceNotes.length > 0) {
      enrichedPrompt += `\n\nReference guide (keep exact character appearance from start to finish using ONLY these reference images by order): ${referenceNotes.join("; ")}.`;
    }

    const payload = {
      model: modelObj.apiModel,
      prompt: enrichedPrompt,
      duration: safeDuration,
      resolution: safeResolution,
      aspect_ratio: safeAspectRatio
    };
    if (referenceImages.length > 0) payload.reference_images = referenceImages;

    const createResponse = await fetch(BEATAPI_CREATE_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const createData = await createResponse.json().catch(() => ({}));
    if (!createResponse.ok) {
      const rawError = createData.detail || createData.message || createData.error || "Error al crear tarea de video";
      return res.status(createResponse.status).json({ error: typeof rawError === "string" ? rawError : JSON.stringify(rawError) });
    }

    user.credits -= requiredCredits;
    const taskObj = createData.data && typeof createData.data === "object" ? createData.data : createData;
    const providerTaskId = taskObj.task_id || taskObj.id || `local_${Date.now()}`;
    const localJobId = `job_${crypto.randomBytes(8).toString("hex")}`;
    const sourceVideoUrl = extractVideoUrl(createData);
    const initialStatus = normalizeJobStatus(extractRawStatus(createData, taskObj), Boolean(sourceVideoUrl));
    const createdAt = new Date().toISOString();

    let proxiedVideoUrl = null;
    if (sourceVideoUrl && initialStatus === "completed") {
      await cacheRemoteVideoToDisk(localJobId, sourceVideoUrl);
      proxiedVideoUrl = buildProxyVideoUrl(req, localJobId);
    }

    const activeModelName = String(modelName || modelObj.name);
    const jobRecord = {
      jobId: localJobId,
      providerTaskId,
      userId: user.id,
      isAdminBilling: isAdmin,
      billingMode: isAdmin ? "provider" : "client",
      prompt: cleanRawPrompt,
      usedPrompt: enrichedPrompt,
      model: modelObj.apiModel,
      modelId: modelObj.id,
      modelName: activeModelName,
      duration: safeDuration,
      resolution: safeResolution,
      aspectRatio: safeAspectRatio,
      sceneType: sceneType || "standard",
      referenceImages,
      creditsCharged: requiredCredits,
      status: initialStatus,
      progress: initialStatus === "completed" ? 100 : 18,
      sourceVideoUrl,
      videoUrl: proxiedVideoUrl,
      createdAt,
      updatedAt: createdAt,
      error: null
    };

    store.jobs[localJobId] = jobRecord;
    user.scenes.unshift({
      jobId: localJobId,
      prompt: cleanRawPrompt,
      model: modelObj.apiModel,
      modelId: modelObj.id,
      modelName: activeModelName,
      duration: safeDuration,
      resolution: safeResolution,
      aspectRatio: safeAspectRatio,
      creditsCharged: requiredCredits,
      status: initialStatus,
      videoUrl: proxiedVideoUrl,
      createdAt
    });
    user.scenes = user.scenes.slice(0, 100);
    saveStore(store);

    return res.json({
      success: true,
      jobId: localJobId,
      taskId: providerTaskId,
      model: modelObj.apiModel,
      modelId: modelObj.id,
      modelName: activeModelName,
      billingMode: isAdmin ? "provider" : "client",
      status: jobRecord.status,
      progress: jobRecord.progress,
      videoUrl: jobRecord.videoUrl,
      referenceImages,
      creditsCharged: requiredCredits,
      remainingCredits: user.credits,
      scenes: user.scenes,
      usedPrompt: enrichedPrompt,
      appliedResolution: safeResolution,
      appliedDuration: safeDuration,
      appliedReferenceImagesCount: referenceImages.length
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error interno en el servidor" });
  }
});

app.get("/api/video-status/:jobId", async (req, res) => {
  try {
    const { jobId } = req.params;
    const fallbackTaskId = String(req.query.taskId || "").trim();
    const store = loadStore();
    let job = store.jobs[jobId];

    const apiKey = process.env.BEATAPI_API_KEY || process.env.VIDEO_PROVIDER_API_KEY;
    if (!apiKey) return res.status(400).json({ error: "Falta BEATAPI_API_KEY en .env" });

    if (!job && fallbackTaskId) {
      const statusResponse = await fetch(`${BEATAPI_TASK_BASE_URL}/${encodeURIComponent(fallbackTaskId)}`, {
        method: "GET",
        headers: { Authorization: `Bearer ${apiKey}` }
      });
      const statusData = await statusResponse.json().catch(() => ({}));
      if (!statusResponse.ok) {
        return res.status(statusResponse.status).json({
          error: statusData.detail || statusData.message || statusData.error || "Error consultando estado de generación"
        });
      }
      const current = statusData.data && typeof statusData.data === "object" ? statusData.data : statusData;
      const sourceVideoUrl = extractVideoUrl(statusData);
      const normalized = normalizeJobStatus(extractRawStatus(statusData, current), Boolean(sourceVideoUrl));
      const authedUser = getAuthenticatedUser(store, req) || store.users.usr_admin;

      let proxiedVideoUrl = null;
      if (sourceVideoUrl && normalized === "completed") {
        await cacheRemoteVideoToDisk(jobId, sourceVideoUrl);
        proxiedVideoUrl = buildProxyVideoUrl(req, jobId);
      }

      job = {
        jobId,
        providerTaskId: fallbackTaskId,
        userId: authedUser ? authedUser.id : "usr_admin",
        status: normalized,
        progress: normalized === "completed" ? 100 : 50,
        sourceVideoUrl: sourceVideoUrl || null,
        videoUrl: proxiedVideoUrl,
        updatedAt: new Date().toISOString(),
        error: null
      };
      store.jobs[jobId] = job;
      saveStore(store);

      return res.json({
        success: true,
        ...job,
        remainingCredits: authedUser ? authedUser.credits : undefined,
        scenes: authedUser ? authedUser.scenes : []
      });
    }

    if (!job) return res.status(404).json({ error: "Tarea de video no encontrada." });

    const user = store.users[job.userId] || getAuthenticatedUser(store, req);
    if ((job.status === "completed" || job.status === "failed") && job.videoUrl) {
      return res.json({
        success: true,
        ...job,
        remainingCredits: user ? user.credits : undefined,
        scenes: user ? user.scenes : []
      });
    }

    const taskToQuery = job.providerTaskId || fallbackTaskId;
    const statusResponse = await fetch(`${BEATAPI_TASK_BASE_URL}/${encodeURIComponent(taskToQuery)}`, {
      method: "GET",
      headers: { Authorization: `Bearer ${apiKey}` }
    });
    const statusData = await statusResponse.json().catch(() => ({}));
    if (!statusResponse.ok) {
      return res.status(statusResponse.status).json({
        error: statusData.detail || statusData.message || statusData.error || "Error consultando estado de generación"
      });
    }

    const current = statusData.data && typeof statusData.data === "object" ? statusData.data : statusData;
    const sourceVideoUrl = extractVideoUrl(statusData) || job.sourceVideoUrl || null;
    const normalized = normalizeJobStatus(extractRawStatus(statusData, current), Boolean(sourceVideoUrl));

    job.status = normalized;
    job.sourceVideoUrl = sourceVideoUrl;
    job.updatedAt = new Date().toISOString();

    const sceneItem = user && Array.isArray(user.scenes) ? user.scenes.find((s) => s.jobId === job.jobId) : null;

    if (normalized === "completed") {
      if (sourceVideoUrl) {
        await cacheRemoteVideoToDisk(job.jobId, sourceVideoUrl);
        job.videoUrl = buildProxyVideoUrl(req, job.jobId);
      }
      job.progress = 100;
      if (sceneItem) {
        sceneItem.status = "completed";
        if (job.videoUrl) sceneItem.videoUrl = job.videoUrl;
      }
    } else if (normalized === "failed") {
      job.progress = 0;
      job.error = current.error || current.message || "La generación del video falló.";
      if (!job.refunded && user && Number(job.creditsCharged) > 0) {
        user.credits += Number(job.creditsCharged);
        job.refunded = true;
      }
      if (sceneItem) sceneItem.status = "failed";
    } else {
      job.progress = Math.min(92, (Number(job.progress) || 20) + 12);
      if (sceneItem) sceneItem.status = normalized;
    }

    saveStore(store);

    return res.json({
      success: true,
      ...job,
      remainingCredits: user ? user.credits : undefined,
      scenes: user ? user.scenes : []
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error consultando progreso del video" });
  }
});

app.listen(PORT, () => {
  console.log(`SeedCloud corriendo en http://localhost:${PORT}`);
});