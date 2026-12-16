require("dotenv").config();
const express = require("express");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

const UPLOAD_DIR = path.join(__dirname, "uploads");
const DATA_DIR = path.join(__dirname, "data");
const STATE_FILE = path.join(DATA_DIR, "store.json");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

app.use(express.json({ limit: "25mb" }));
app.use(express.static(__dirname));
app.use("/uploads", express.static(UPLOAD_DIR));

const BEATAPI_CREATE_URL = "https://api.beatapi.io/v1/videos/tasks";
const BEATAPI_TASK_BASE_URL = "https://api.beatapi.io/v1/videos/tasks";

const FLASH_MODEL_ID = process.env.BEATAPI_FLASH_MODEL || "seedance-2.5-flash";
const PRO_MODEL_ID = process.env.BEATAPI_PRO_MODEL || "seedance-2.5";

const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || "lucasjosue0818@gmail.com")
  .trim()
  .toLowerCase();

const PAYPAL_ENV = String(process.env.PAYPAL_ENV || "sandbox")
  .trim()
  .toLowerCase();
const PAYPAL_CLIENT_ID = String(process.env.PAYPAL_CLIENT_ID || "").trim();
const PAYPAL_CLIENT_SECRET = String(process.env.PAYPAL_CLIENT_SECRET || "").trim();
const PAYPAL_BASE_URL =
  PAYPAL_ENV === "live"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";

// Pasarela de tarjeta para República Dominicana (Banco Popular / procesador local)
const RD_CARD_GATEWAY_URL = String(process.env.RD_CARD_GATEWAY_URL || "").trim();
const RD_CARD_GATEWAY_KEY = String(process.env.RD_CARD_GATEWAY_KEY || "").trim();
const RD_SETTLEMENT_CURRENCY = "DOP";
const RD_SETTLEMENT_BANK = "Banco Popular Dominicano";

const BONUS_PER_PURCHASE = 100;

// Tarifas públicas por segundo (en créditos) para clientes
const CREDIT_RATE_PER_SECOND = {
  "480p": 110,
  "720p": 190,
  "1080p": 300
};

// Costo equivalente al proveedor exclusivamente para el administrador (por segundo)
const ADMIN_RATE_PER_SECOND = {
  "480p": 6.7,
  "720p": 15.5,
  "1080p": 26.5
};

// Todos los planes activos (cuadrícula 3x2)
const SIX_PLANS = [
  {
    id: "plan-10",
    name: "Plan $10",
    priceUsd: 10,
    baseCredits: 10000,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: "Inicio",
    active: true
  },
  {
    id: "plan-15",
    name: "Plan $15",
    priceUsd: 15,
    baseCredits: 16000,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: "Impulso",
    active: true
  },
  {
    id: "plan-20",
    name: "Plan $20",
    priceUsd: 20,
    baseCredits: 21500,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: "Creador",
    active: true
  },
  {
    id: "plan-50",
    name: "Plan $50",
    priceUsd: 50,
    baseCredits: 57000,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: "Estudio",
    active: true
  },
  {
    id: "plan-75",
    name: "Plan $75",
    priceUsd: 75,
    baseCredits: 88500,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: "Avanzado",
    active: true
  },
  {
    id: "plan-100",
    name: "Plan $100",
    priceUsd: 100,
    baseCredits: 120000,
    bonusCredits: BONUS_PER_PURCHASE,
    tier: "Productora",
    active: true
  }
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

// Cupones activos para planes y paquetes
const ACTIVE_COUPONS = {
  SEED10: {
    code: "SEED10",
    discountPercent: 10,
    extraBonusCredits: 250,
    description: "10% de descuento + 250 créditos extra",
    active: true
  },
  VIP15: {
    code: "VIP15",
    discountPercent: 15,
    extraBonusCredits: 500,
    description: "15% de descuento + 500 créditos extra",
    active: true
  },
  CREATOR20: {
    code: "CREATOR20",
    discountPercent: 20,
    extraBonusCredits: 1000,
    description: "20% de descuento + 1,000 créditos extra",
    active: true
  },
  BONUS500: {
    code: "BONUS500",
    discountPercent: 0,
    extraBonusCredits: 500,
    description: "Sin descuento en precio + 500 créditos extra",
    active: true
  }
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
    pendingOrders: {}
  };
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
      pendingOrders: parsed.pendingOrders || {}
    };

    let adminFound = null;
    for (const u of Object.values(store.users)) {
      if (syncExclusiveAdminState(u)) {
        adminFound = u;
      }
    }
    if (!adminFound) {
      store.users[base.users.usr_admin.id] = base.users.usr_admin;
    }
    return store;
  } catch (err) {
    return createDefaultStore();
  }
}

function saveStore(store) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(store, null, 2), "utf8");
}

function findUserByEmail(store, email) {
  const target = normalizeEmail(email);
  if (!target) return null;
  for (const u of Object.values(store.users)) {
    if (normalizeEmail(u.email) === target) {
      return u;
    }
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

  if (!token || !store.sessions[token]) {
    return null;
  }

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
  const discountedPrice = Number(
    (originalPriceUsd * (1 - discountPercent / 100)).toFixed(2)
  );
  const finalPriceUsd = Math.max(0.5, discountedPrice);
  const baseCredits = Number(item.baseCredits) || 0;
  const bonusCredits =
    (Number(item.bonusCredits) || BONUS_PER_PURCHASE) +
    (coupon ? Number(coupon.extraBonusCredits) || 0 : 0);
  const totalCredits = baseCredits + bonusCredits;

  return {
    item,
    coupon,
    originalPriceUsd,
    finalPriceUsd,
    baseCredits,
    bonusCredits,
    totalCredits
  };
}

function isPayPalConfigured() {
  return Boolean(PAYPAL_CLIENT_ID && PAYPAL_CLIENT_SECRET);
}

function isRdCardGatewayConfigured() {
  return Boolean(RD_CARD_GATEWAY_URL && RD_CARD_GATEWAY_KEY);
}

function detectCountryFromRequest(req) {
  const headerCandidates = [
    req.headers["x-country"],
    req.headers["cf-ipcountry"],
    req.headers["x-vercel-ip-country"],
    req.headers["x-geo-country"],
    req.headers["x-appengine-country"]
  ];

  for (const val of headerCandidates) {
    const clean = String(val || "").trim().toUpperCase();
    if (clean && clean !== "XX" && clean !== "T1" && clean !== "UNKNOWN") {
      return {
        country: clean,
        isDominican: clean === "DO"
      };
    }
  }

  return {
    country: null,
    isDominican: false
  };
}

function detectCardBrand(cardNumberRaw) {
  const digits = String(cardNumberRaw || "").replace(/\D+/g, "");
  if (/^4/.test(digits)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(digits)) return "Mastercard";
  if (/^3[47]/.test(digits)) return "American Express";
  if (/^6(?:011|5)/.test(digits)) return "Discover";
  return "Tarjeta";
}

async function getPayPalAccessToken() {
  if (!isPayPalConfigured()) {
    throw new Error("Faltan PAYPAL_CLIENT_ID o PAYPAL_CLIENT_SECRET en .env");
  }
  const basicAuth = Buffer.from(
    `${PAYPAL_CLIENT_ID}:${PAYPAL_CLIENT_SECRET}`
  ).toString("base64");

  const tokenRes = await fetch(`${PAYPAL_BASE_URL}/v1/oauth2/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basicAuth}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body: "grant_type=client_credentials"
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(
      tokenData.error_description || tokenData.message || "Error autenticando con PayPal"
    );
  }
  return tokenData.access_token;
}

async function createPayPalOrder({ amountUsd, description, customId }) {
  const accessToken = await getPayPalAccessToken();
  const orderRes = await fetch(`${PAYPAL_BASE_URL}/v2/checkout/orders`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      intent: "CAPTURE",
      purchase_units: [
        {
          description: String(description || "SeedCloud Credits").slice(0, 120),
          custom_id: String(customId || "").slice(0, 120),
          amount: {
            currency_code: "USD",
            value: Number(amountUsd).toFixed(2)
          }
        }
      ],
      payment_source: {
        paypal: {
          experience_context: {
            payment_method_preference: "UNRESTRICTED",
            user_action: "PAY_NOW"
          }
        }
      }
    })
  });

  const orderData = await orderRes.json();
  if (!orderRes.ok || !orderData.id) {
    throw new Error(
      orderData.message ||
        (Array.isArray(orderData.details) &&
          orderData.details[0] &&
          orderData.details[0].description) ||
        "No se pudo crear la orden en PayPal"
    );
  }
  return orderData;
}

async function capturePayPalOrder(orderId) {
  const accessToken = await getPayPalAccessToken();
  const captureRes = await fetch(
    `${PAYPAL_BASE_URL}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json"
      }
    }
  );

  const captureData = await captureRes.json();
  if (!captureRes.ok) {
    throw new Error(
      captureData.message ||
        (Array.isArray(captureData.details) &&
          captureData.details[0] &&
          captureData.details[0].description) ||
        "No se pudo capturar el pago en PayPal"
    );
  }

  const isCompleted =
    captureData.status === "COMPLETED" ||
    (Array.isArray(captureData.purchase_units) &&
      captureData.purchase_units.some(
        (pu) =>
          pu.payments &&
          Array.isArray(pu.payments.captures) &&
          pu.payments.captures.some((cap) => cap.status === "COMPLETED")
      ));

  if (!isCompleted) {
    throw new Error(`El pago en PayPal no quedó completado (estado: ${captureData.status || "desconocido"}).`);
  }

  return captureData;
}

function applyPurchaseToUser(store, user, summary, paymentRef, extraMeta = {}) {
  const isPlan = summary.item.id.startsWith("plan-");
  user.credits += summary.totalCredits;
  if (isPlan) {
    user.activePlan = summary.item.name;
  }

  user.purchases.push({
    type: isPlan ? "plan" : "credit_package",
    itemId: summary.item.id,
    packageId: isPlan ? undefined : summary.item.id,
    planId: isPlan ? summary.item.id : undefined,
    name: summary.item.name,
    priceUsd: summary.finalPriceUsd,
    originalPriceUsd: summary.originalPriceUsd,
    couponCode: summary.coupon ? summary.coupon.code : null,
    baseCredits: summary.baseCredits,
    bonusCredits: summary.bonusCredits,
    totalCredits: summary.totalCredits,
    paymentRef: paymentRef || `PP-${Date.now()}`,
    channel: extraMeta.channel || "paypal",
    settlementCurrency: extraMeta.settlementCurrency || "USD",
    settlementBank: extraMeta.settlementBank || null,
    createdAt: new Date().toISOString()
  });

  saveStore(store);
}

function resolveModelSelection(requestedModelId, resolution, sceneType) {
  const cleanReq = String(requestedModelId || "").trim();
  const forceProByRes = resolution === "1080p";
  const forceProByMode = sceneType === "web-scene" || cleanReq === PRO_MODEL_ID;

  if (forceProByRes || forceProByMode) {
    return {
      model: PRO_MODEL_ID,
      modeUsed: "pro"
    };
  }

  if (cleanReq && !cleanReq.startsWith("fal-ai/")) {
    return {
      model: cleanReq,
      modeUsed: cleanReq.includes("flash") ? "flash" : "custom"
    };
  }

  return {
    model: FLASH_MODEL_ID,
    modeUsed: "flash"
  };
}

function calculateVideoCredits(durationSec, resolution, isAdmin = false) {
  const safeDuration = Math.min(30, Math.max(4, Number(durationSec) || 10));
  const safeRes = CREDIT_RATE_PER_SECOND[resolution] ? resolution : "480p";
  if (isAdmin) {
    const adminRate = ADMIN_RATE_PER_SECOND[safeRes];
    return Math.max(1, Math.ceil(safeDuration * adminRate));
  }
  const publicRate = CREDIT_RATE_PER_SECOND[safeRes];
  return Math.ceil(safeDuration * publicRate);
}

function getPublicBaseUrl(req) {
  if (process.env.PUBLIC_BASE_URL) {
    return process.env.PUBLIC_BASE_URL.replace(/\/+$/, "");
  }
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.get("host") || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function extractVideoUrl(dataObj) {
  if (!dataObj || typeof dataObj !== "object") return null;
  const d = dataObj.data || dataObj;
  return (
    d.video_url ||
    d.result_url ||
    d.output_url ||
    d.url ||
    (Array.isArray(d.videos) && d.videos[0] && (d.videos[0].url || d.videos[0].video_url)) ||
    (Array.isArray(d.output) && d.output[0] && (d.output[0].url || d.output[0].video_url)) ||
    null
  );
}

function normalizeJobStatus(rawStatus, hasVideoUrl) {
  const s = String(rawStatus || "").toLowerCase();
  if (hasVideoUrl || ["completed", "succeeded", "success", "done", "finished"].includes(s)) {
    return "completed";
  }
  if (["failed", "error", "cancelled", "canceled"].includes(s)) {
    return "failed";
  }
  if (["running", "processing", "in_progress"].includes(s)) {
    return "processing";
  }
  return "queued";
}

// Registro de cuenta pública (inicia en 0 créditos hasta comprar; admin exclusivo entra con tarifa de proveedor)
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
  const existing = findUserByEmail(store, cleanEmail);
  if (existing) {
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
  store.sessions[token] = {
    userId: newUser.id,
    createdAt: new Date().toISOString()
  };
  saveStore(store);

  return res.json({
    success: true,
    sessionToken: token,
    user: sanitizeUser(newUser)
  });
});

// Inicio de sesión con correo y contraseña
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
  store.sessions[token] = {
    userId: user.id,
    createdAt: new Date().toISOString()
  };
  saveStore(store);

  return res.json({
    success: true,
    sessionToken: token,
    user: sanitizeUser(user)
  });
});

// Subida directa de imagen desde el botón "+"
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
    const fullPath = path.join(UPLOAD_DIR, uniqueName);
    fs.writeFileSync(fullPath, buffer);

    const fileUrl = `${getPublicBaseUrl(req)}/uploads/${uniqueName}`;
    return res.json({
      success: true,
      url: fileUrl,
      path: `/uploads/${uniqueName}`,
      fileName: uniqueName
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error al guardar la imagen." });
  }
});

// Estado de cuenta, proyectos guardados, planes, paquetes y cupones activos
app.get("/api/account", (req, res) => {
  const store = loadStore();
  const user = getAuthenticatedUser(store, req);
  const exclusiveAdmin = Boolean(user && isAdminEmail(user.email));
  const geo = detectCountryFromRequest(req);
  const resolvedPaypalClientId =
    typeof PAYPAL_CLIENT_ID === "string" && PAYPAL_CLIENT_ID.trim()
      ? PAYPAL_CLIENT_ID.trim()
      : (process.env.PAYPAL_CLIENT_ID || "").trim();

  return res.json({
    authenticated: Boolean(user),
    adminEmail: ADMIN_EMAIL,
    defaultModel: FLASH_MODEL_ID,
    visitorCountry: geo.country,
    isDominicanVisitor: geo.isDominican,
    rdCardGatewayConfigured: isRdCardGatewayConfigured(),
    paypalConfigured: Boolean(isPayPalConfigured() && resolvedPaypalClientId),
    paypalClientId: resolvedPaypalClientId,
    paypalEnv:
      typeof PAYPAL_ENV === "string" && PAYPAL_ENV.trim()
        ? PAYPAL_ENV.trim()
        : (process.env.PAYPAL_ENV || "live").trim(),
    user: user ? sanitizeUser(user) : null,
    scenes: user ? user.scenes : [],
    bonusPerPurchase: BONUS_PER_PURCHASE,
    plans: SIX_PLANS.map((p) => ({
      ...p,
      totalCredits: p.baseCredits + p.bonusCredits
    })),
    packages: CREDIT_PACKAGES.map((pkg) => ({
      ...pkg,
      totalCredits: pkg.baseCredits + pkg.bonusCredits
    })),
    coupons: Object.values(ACTIVE_COUPONS),
    ratesPerSecond: CREDIT_RATE_PER_SECOND,
    adminRatesPerSecond: ADMIN_RATE_PER_SECOND,
    activeRatesPerSecond: exclusiveAdmin ? ADMIN_RATE_PER_SECOND : CREDIT_RATE_PER_SECOND
  });
});

// Cobro con tarjeta para clientes de República Dominicana (monto en USD, liquidación en DOP a Banco Popular)
app.post("/api/rd-card/charge", async (req, res) => {
  try {
    const store = loadStore();
    const user = getAuthenticatedUser(store, req);
    if (!user) {
      return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña primero." });
    }

    if (!isRdCardGatewayConfigured()) {
      return res.status(503).json({
        error: "La pasarela de tarjeta para República Dominicana aún no está configurada en el servidor."
      });
    }

    const {
      itemType,
      itemId,
      planId,
      packageId,
      couponCode,
      cardholderName,
      cardNumber,
      expiry,
      cvv
    } = req.body || {};

    const cleanName = String(cardholderName || "").trim();
    const cleanDigits = String(cardNumber || "").replace(/\D+/g, "");
    const cleanExpiry = String(expiry || "").trim();
    const cleanCvv = String(cvv || "").replace(/\D+/g, "");

    if (!cleanName || cleanDigits.length < 13 || cleanDigits.length > 19 || !cleanExpiry || cleanCvv.length < 3) {
      return res.status(400).json({ error: "Completa correctamente los datos de la tarjeta." });
    }

    const resolvedType = itemType || (planId ? "plan" : "package");
    const resolvedId = itemId || planId || packageId;
    const item = findCatalogItem(resolvedType, resolvedId);
    if (!item) {
      return res.status(404).json({ error: "Plan o paquete no encontrado." });
    }

    const summary = computePricingSummary(item, couponCode);
    const cardBrand = detectCardBrand(cleanDigits);

    const gatewayRes = await fetch(RD_CARD_GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RD_CARD_GATEWAY_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        amountUsd: summary.finalPriceUsd,
        currency: "USD",
        settlementCurrency: RD_SETTLEMENT_CURRENCY,
        settlementBank: RD_SETTLEMENT_BANK,
        cardBrand,
        cardholderName: cleanName,
        cardNumber: cleanDigits,
        expiry: cleanExpiry,
        cvv: cleanCvv,
        description: `${item.name} (${summary.totalCredits.toLocaleString()} créditos)`
      })
    });

    const gatewayData = await gatewayRes.json().catch(() => ({}));
    if (!gatewayRes.ok || gatewayData.approved === false) {
      return res.status(402).json({
        error: gatewayData.error || gatewayData.message || "El pago con tarjeta no fue aprobado."
      });
    }

    const txRef = gatewayData.reference || gatewayData.transactionId || `RD-${Date.now()}`;
    applyPurchaseToUser(store, user, summary, txRef, {
      channel: "rd_card",
      settlementCurrency: RD_SETTLEMENT_CURRENCY,
      settlementBank: RD_SETTLEMENT_BANK
    });

    return res.json({
      success: true,
      cardBrand,
      reference: txRef,
      message: `${item.name} activado: +${summary.totalCredits.toLocaleString()} créditos acreditados.`,
      addedCredits: summary.totalCredits,
      bonusCredits: summary.bonusCredits,
      credits: user.credits,
      user: sanitizeUser(user)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error procesando el pago con tarjeta." });
  }
});

// Validar cupón activo
app.post("/api/coupons/validate", (req, res) => {
  const { code, itemType, itemId } = req.body || {};
  const coupon = resolveCoupon(code);
  if (!coupon) {
    return res.status(404).json({ error: "Cupón no válido o inactivo." });
  }

  const item = itemId ? findCatalogItem(itemType || "package", itemId) : null;
  const pricing = item ? computePricingSummary(item, coupon.code) : null;

  return res.json({
    success: true,
    coupon,
    pricing
  });
});

// Crear orden de PayPal para un plan o paquete (cobro hacia tu cuenta PayPal)
app.post("/api/paypal/create-order", async (req, res) => {
  try {
    const store = loadStore();
    const user = getAuthenticatedUser(store, req);
    if (!user) {
      return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña primero." });
    }

    const { itemType, itemId, planId, packageId, couponCode } = req.body || {};
    const resolvedType = itemType || (planId ? "plan" : "package");
    const resolvedId = itemId || planId || packageId;

    const item = findCatalogItem(resolvedType, resolvedId);
    if (!item) {
      return res.status(404).json({ error: "Plan o paquete no encontrado." });
    }

    const summary = computePricingSummary(item, couponCode);
    const order = await createPayPalOrder({
      amountUsd: summary.finalPriceUsd,
      description: `${item.name} (${summary.totalCredits.toLocaleString()} créditos)`,
      customId: `${user.id}:${item.id}:${summary.coupon ? summary.coupon.code : "NONE"}`
    });

    store.pendingOrders[order.id] = {
      orderId: order.id,
      userId: user.id,
      itemType: resolvedType,
      itemId: item.id,
      couponCode: summary.coupon ? summary.coupon.code : null,
      amountUsd: summary.finalPriceUsd,
      totalCredits: summary.totalCredits,
      createdAt: new Date().toISOString()
    };
    saveStore(store);

    return res.json({
      success: true,
      orderId: order.id,
      amountUsd: summary.finalPriceUsd,
      totalCredits: summary.totalCredits,
      coupon: summary.coupon
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error creando orden de PayPal." });
  }
});

// Capturar orden de PayPal y acreditar créditos al usuario
app.post("/api/paypal/capture-order", async (req, res) => {
  try {
    const store = loadStore();
    const user = getAuthenticatedUser(store, req);
    if (!user) {
      return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña primero." });
    }

    const { orderId, itemType, itemId, planId, packageId, couponCode } = req.body || {};
    if (!orderId) {
      return res.status(400).json({ error: "Falta el ID de la orden de PayPal." });
    }

    const pending = store.pendingOrders[orderId];
    const resolvedType = (pending && pending.itemType) || itemType || (planId ? "plan" : "package");
    const resolvedId = (pending && pending.itemId) || itemId || planId || packageId;
    const resolvedCoupon = (pending && pending.couponCode) || couponCode || "";

    const item = findCatalogItem(resolvedType, resolvedId);
    if (!item) {
      return res.status(404).json({ error: "Plan o paquete no encontrado." });
    }

    const captureData = await capturePayPalOrder(orderId);
    const summary = computePricingSummary(item, resolvedCoupon);

    if (pending) {
      delete store.pendingOrders[orderId];
    }

    applyPurchaseToUser(store, user, summary, `PP-${orderId}`);

    return res.json({
      success: true,
      orderId,
      captureStatus: captureData.status || "COMPLETED",
      message: `${item.name} activado: +${summary.totalCredits.toLocaleString()} créditos acreditados.`,
      addedCredits: summary.totalCredits,
      bonusCredits: summary.bonusCredits,
      credits: user.credits,
      user: sanitizeUser(user)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error capturando pago de PayPal." });
  }
});

// Eliminar un proyecto del usuario autenticado
app.delete("/api/scenes/:jobId", (req, res) => {
  const { jobId } = req.params;
  const store = loadStore();
  const user = getAuthenticatedUser(store, req);

  if (!user) {
    return res.status(401).json({ error: "Inicia sesión para gestionar tus proyectos." });
  }

  user.scenes = user.scenes.filter((s) => s.jobId !== jobId);
  if (store.jobs[jobId] && store.jobs[jobId].userId === user.id) {
    delete store.jobs[jobId];
  }
  saveStore(store);

  return res.json({
    success: true,
    scenes: user.scenes
  });
});

// Confirmación de compra de paquete de créditos (+100 créditos de regalo + cupón opcional)
app.post("/api/buy-package", async (req, res) => {
  try {
    const { packageId, paymentConfirmed, paymentRef, orderId, couponCode } = req.body || {};
    const store = loadStore();
    const user = getAuthenticatedUser(store, req);

    if (!user) {
      return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña primero." });
    }

    const pkg = findCatalogItem("package", packageId);
    if (!pkg) {
      return res.status(404).json({ error: "Paquete de créditos no encontrado." });
    }

    let ref = paymentRef || "";
    if (orderId) {
      await capturePayPalOrder(orderId);
      if (store.pendingOrders && store.pendingOrders[orderId]) {
        delete store.pendingOrders[orderId];
      }
      ref = `PP-${orderId}`;
    } else if (!paymentConfirmed) {
      return res.status(400).json({ error: "El pago aún no ha sido confirmado. No se acreditaron créditos." });
    } else if (!ref) {
      ref = `CONF-${Date.now()}`;
    }

    const summary = computePricingSummary(pkg, couponCode);
    applyPurchaseToUser(store, user, summary, ref);

    return res.json({
      success: true,
      message: `${pkg.name} confirmado: +${pkg.baseCredits.toLocaleString()} créditos + ${summary.bonusCredits.toLocaleString()} créditos de regalo (${summary.totalCredits.toLocaleString()} en total).`,
      addedCredits: summary.totalCredits,
      bonusCredits: summary.bonusCredits,
      credits: user.credits,
      user: sanitizeUser(user)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error al confirmar compra de paquete." });
  }
});

// Confirmación de activación de plan (+100 créditos de regalo + cupón opcional)
app.post("/api/subscribe-plan", async (req, res) => {
  try {
    const { planId, paymentConfirmed, paymentRef, orderId, couponCode } = req.body || {};
    const store = loadStore();
    const user = getAuthenticatedUser(store, req);

    if (!user) {
      return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña primero." });
    }

    const plan = findCatalogItem("plan", planId);
    if (!plan) {
      return res.status(404).json({ error: "Plan no encontrado." });
    }

    let ref = paymentRef || "";
    if (orderId) {
      await capturePayPalOrder(orderId);
      if (store.pendingOrders && store.pendingOrders[orderId]) {
        delete store.pendingOrders[orderId];
      }
      ref = `PP-${orderId}`;
    } else if (!paymentConfirmed) {
      return res.status(400).json({ error: "El pago aún no ha sido confirmado. No se acreditaron créditos." });
    } else if (!ref) {
      ref = `CONF-${Date.now()}`;
    }

    const summary = computePricingSummary(plan, couponCode);
    applyPurchaseToUser(store, user, summary, ref);

    return res.json({
      success: true,
      message: `${plan.name} activado: +${plan.baseCredits.toLocaleString()} créditos + ${summary.bonusCredits.toLocaleString()} créditos de regalo (${summary.totalCredits.toLocaleString()} en total).`,
      addedCredits: summary.totalCredits,
      bonusCredits: summary.bonusCredits,
      credits: user.credits,
      user: sanitizeUser(user)
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Error al activar el plan." });
  }
});

// Crear tarea de video y guardarla en Proyectos del usuario
app.post("/api/generate-video", async (req, res) => {
  try {
    const apiKey = process.env.BEATAPI_API_KEY || process.env.VIDEO_PROVIDER_API_KEY;
    if (!apiKey) {
      return res.status(400).json({
        error: "Falta configurar BEATAPI_API_KEY en tu archivo .env"
      });
    }

    const store = loadStore();
    const user = getAuthenticatedUser(store, req);
    if (!user) {
      return res.status(401).json({ error: "Inicia sesión con tu correo y contraseña para generar videos." });
    }

    const isAdmin = syncExclusiveAdminState(user);
    const {
      prompt,
      modelId,
      resolution,
      duration,
      aspectRatio,
      characters,
      sceneType
    } = req.body || {};

    const cleanRawPrompt = String(prompt || "").trim();
    if (!cleanRawPrompt) {
      return res.status(400).json({ error: "Escribe el guion o prompt para generar la escena." });
    }

    const safeDuration = Math.min(30, Math.max(4, Number(duration) || 10));
    const safeResolution = CREDIT_RATE_PER_SECOND[resolution] ? resolution : "480p";
    const safeAspectRatio = aspectRatio || "9:16";
    const requiredCredits = calculateVideoCredits(safeDuration, safeResolution, isAdmin);

    if (user.credits < requiredCredits) {
      return res.status(402).json({
        error: `Créditos insuficientes. Esta escena cuesta ${requiredCredits.toLocaleString()} créditos y tienes ${user.credits.toLocaleString()}.`,
        requiredCredits,
        currentCredits: user.credits
      });
    }

    let enrichedPrompt = cleanRawPrompt
      .replace(/--ar\s+\S+/gi, "")
      .replace(/--v\s+\S+/gi, "")
      .trim();

    if (sceneType === "web-scene") {
      enrichedPrompt += " High-impact commercial web scene, clean framing, smooth camera motion.";
    }

    const lowerPrompt = enrichedPrompt.toLowerCase();
    const referenceImages = [];
    const referenceNotes = [];

    if (Array.isArray(characters)) {
      for (const char of characters) {
        const cleanTag = typeof char.tag === "string" ? char.tag.trim() : "";
        const isMentioned =
          cleanTag.length > 0 && lowerPrompt.includes(cleanTag.toLowerCase());

        if (!isMentioned) continue;

        const cleanUrl = typeof char.imageUrl === "string" ? char.imageUrl.trim() : "";
        const isValidUrl = /^https?:\/\//i.test(cleanUrl);

        if (isValidUrl && referenceImages.length < 30) {
          referenceImages.push(cleanUrl);
          const positionNumber = referenceImages.length;
          referenceNotes.push(`Reference image #${positionNumber} (${cleanTag})`);
        }
      }
    }

    if (referenceNotes.length > 0) {
      enrichedPrompt += `\n\nReference guide (keep exact character appearance from start to finish using ONLY these reference images by order): ${referenceNotes.join("; ")}.`;
    }

    const { model: selectedModel, modeUsed } = resolveModelSelection(
      modelId,
      safeResolution,
      sceneType
    );

    const payload = {
      model: selectedModel,
      prompt: enrichedPrompt,
      duration: safeDuration,
      resolution: safeResolution,
      aspect_ratio: safeAspectRatio
    };

    if (referenceImages.length > 0) {
      payload.reference_images = referenceImages;
    }

    const createResponse = await fetch(BEATAPI_CREATE_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const createData = await createResponse.json();
    if (!createResponse.ok) {
      const rawError =
        createData.detail ||
        createData.message ||
        createData.error ||
        "Error al crear tarea de video";
      const errorText =
        typeof rawError === "string" ? rawError : JSON.stringify(rawError);
      return res.status(createResponse.status).json({ error: errorText });
    }

    user.credits -= requiredCredits;

    const taskObj = createData.data || createData;
    const providerTaskId = taskObj.task_id || taskObj.id || `local_${Date.now()}`;
    const localJobId = `job_${crypto.randomBytes(8).toString("hex")}`;
    const initialVideoUrl = extractVideoUrl(createData);
    const initialStatus = normalizeJobStatus(
      taskObj.status || taskObj.state,
      Boolean(initialVideoUrl)
    );

    const createdAt = new Date().toISOString();

    const jobRecord = {
      jobId: localJobId,
      providerTaskId,
      userId: user.id,
      isAdminBilling: isAdmin,
      billingMode: isAdmin ? "provider" : "client",
      prompt: cleanRawPrompt,
      usedPrompt: enrichedPrompt,
      model: selectedModel,
      modeUsed,
      duration: safeDuration,
      resolution: safeResolution,
      aspectRatio: safeAspectRatio,
      sceneType: sceneType || "standard",
      referenceImages,
      creditsCharged: requiredCredits,
      status: initialStatus,
      progress: initialStatus === "completed" ? 100 : 18,
      videoUrl: initialVideoUrl,
      createdAt,
      updatedAt: createdAt,
      error: null
    };

    store.jobs[localJobId] = jobRecord;
    user.scenes.unshift({
      jobId: localJobId,
      prompt: cleanRawPrompt,
      model: selectedModel,
      duration: safeDuration,
      resolution: safeResolution,
      aspectRatio: safeAspectRatio,
      creditsCharged: requiredCredits,
      status: initialStatus,
      videoUrl: initialVideoUrl,
      createdAt
    });
    user.scenes = user.scenes.slice(0, 100);

    saveStore(store);

    return res.json({
      success: true,
      jobId: localJobId,
      taskId: providerTaskId,
      model: selectedModel,
      modeUsed,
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
    return res.status(500).json({
      error: err.message || "Error interno en el servidor"
    });
  }
});

// Consultar estado en vivo y actualizar el proyecto del usuario (con respaldo por taskId si se reinició el store)
app.get("/api/video-status/:jobId", async (req, res) => {
  try {
    const { jobId } = req.params;
    const fallbackTaskId = String(req.query.taskId || "").trim();
    const store = loadStore();
    let job = store.jobs[jobId];

    const apiKey = process.env.BEATAPI_API_KEY || process.env.VIDEO_PROVIDER_API_KEY;
    if (!apiKey) {
      return res.status(400).json({ error: "Falta BEATAPI_API_KEY en .env" });
    }

    if (!job && fallbackTaskId) {
      const statusResponse = await fetch(
        `${BEATAPI_TASK_BASE_URL}/${encodeURIComponent(fallbackTaskId)}`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${apiKey}`
          }
        }
      );

      const statusData = await statusResponse.json();
      if (!statusResponse.ok) {
        return res.status(statusResponse.status).json({
          error:
            statusData.detail ||
            statusData.message ||
            statusData.error ||
            "Error consultando estado de generación"
        });
      }

      const current = statusData.data || statusData;
      const videoUrl = extractVideoUrl(statusData);
      const normalized = normalizeJobStatus(
        current.status || current.state,
        Boolean(videoUrl)
      );

      const authedUser = getAuthenticatedUser(store, req) || store.users.usr_admin;
      job = {
        jobId,
        providerTaskId: fallbackTaskId,
        userId: authedUser ? authedUser.id : "usr_admin",
        status: normalized,
        progress: normalized === "completed" ? 100 : 50,
        videoUrl: videoUrl || null,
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

    if (!job) {
      return res.status(404).json({ error: "Tarea de video no encontrada." });
    }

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
    const statusResponse = await fetch(
      `${BEATAPI_TASK_BASE_URL}/${encodeURIComponent(taskToQuery)}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${apiKey}`
        }
      }
    );

    const statusData = await statusResponse.json();
    if (!statusResponse.ok) {
      return res.status(statusResponse.status).json({
        error:
          statusData.detail ||
          statusData.message ||
          statusData.error ||
          "Error consultando estado de generación"
      });
    }

    const current = statusData.data || statusData;
    const videoUrl = extractVideoUrl(statusData);
    const normalized = normalizeJobStatus(
      current.status || current.state,
      Boolean(videoUrl)
    );

    job.status = normalized;
    job.videoUrl = videoUrl || job.videoUrl;
    job.updatedAt = new Date().toISOString();

    const sceneItem = user && Array.isArray(user.scenes)
      ? user.scenes.find((s) => s.jobId === job.jobId)
      : null;

    if (normalized === "completed") {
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
      if (sceneItem) {
        sceneItem.status = "failed";
      }
    } else {
      job.progress = Math.min(92, (Number(job.progress) || 20) + 12);
      if (sceneItem) {
        sceneItem.status = normalized;
      }
    }

    saveStore(store);

    return res.json({
      success: true,
      ...job,
      remainingCredits: user ? user.credits : undefined,
      scenes: user ? user.scenes : []
    });
  } catch (err) {
    return res.status(500).json({
      error: err.message || "Error consultando progreso del video"
    });
  }
});

app.listen(PORT, () => {
  console.log(`SeedCloud corriendo en http://localhost:${PORT}`);
});
