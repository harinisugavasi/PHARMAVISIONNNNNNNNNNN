import { GoogleGenAI } from "@google/genai";
import Busboy from "busboy";
import { createRemoteJWKSet, jwtVerify } from "jose";

const DEFAULT_FIREBASE_PROJECT_ID = "pharmavision-f0963";
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com")
);

const DEFAULT_ALLOWED_ORIGINS = [
  "https://thegit-69-pharma-vision.vercel.app",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173"
];

function getAllowedOrigins() {
  const configured = (process.env.ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
  return new Set([...DEFAULT_ALLOWED_ORIGINS, ...configured]);
}

function isAllowedOrigin(origin, hostHeader) {
  if (!origin) return true;
  if (getAllowedOrigins().has(origin)) return true;
  if (hostHeader) {
    try {
      const originUrl = new URL(origin);
      if (originUrl.host === hostHeader) {
        return true;
      }
    } catch {
      return false;
    }
  }
  return false;
}

export async function verifyFirebaseIdToken(token) {
  const projectId = (
    process.env.FIREBASE_PROJECT_ID ||
    process.env.VITE_FIREBASE_PROJECT_ID ||
    DEFAULT_FIREBASE_PROJECT_ID
  ).trim();

  const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
    issuer: `https://securetoken.google.com/${projectId}`,
    audience: projectId
  });
  if (!payload?.sub) {
    throw new Error("Token missing subject.");
  }
  return payload;
}

const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = Number(process.env.EXTRACT_RATE_LIMIT_MAX || 30);
const rateLimitStore = new Map();

function checkRateLimit(key) {
  const now = Date.now();
  const entry = rateLimitStore.get(key);
  if (!entry || now - entry.windowStart >= RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(key, { count: 1, windowStart: now });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= RATE_LIMIT_MAX_REQUESTS) {
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - entry.windowStart)) / 1000));
    return { allowed: false, retryAfterSec };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB (safely below Vercel's 4.5 MB limit)
export const DEFAULT_FREE_GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
export const DEFAULT_PAID_GEMINI_MODEL = "gemini-3.1-flash-lite";
export const DEFAULT_MODEL_TIMEOUT_MS = 17000;

const VALID_MEDICINE_FORMS = [
  "tablet",
  "capsule",
  "syrup",
  "drops",
  "ointment",
  "injection",
  "others"
];

const EXTRACTION_PROMPT = `
You are an expert pharmaceutical computer vision and medical knowledge assistant.
Examine the provided image of the medicine packaging, label, blister strip, bottle, or prescription carefully.

PRIMARY INSTRUCTIONS:
1. EXTRACT PACKAGING DATA: Read the printed text on the package to extract exact details:
   - brand_name: Trade / Brand name printed on the box/strip (e.g., "Dolo 650", "Augmentin 625 Duo", "Okacet", "Pan 40", "Azithral 500")
   - generic_name: Active chemical ingredient/composition (e.g., "Paracetamol", "Amoxicillin and Potassium Clavulanate", "Cetirizine Hydrochloride")
   - strength: Dosage / potency (e.g., "650 mg", "500 mg / 10 ml", "40 mg")
   - medicine_form: One of "tablet", "capsule", "syrup", "injection", "ointment", "drops", "others"
   - manufacturer: Name of the pharmaceutical manufacturer or marketing company (e.g., "Micro Labs Ltd", "GSK", "Cipla")
   - batch_number: Printed batch / lot code
   - expiry_date: Expiry date formatted strictly as "YYYY-MM-DD" or "YYYY-MM" (e.g. "2027-08-01" or "2027-08")
   - mrp: Numeric Maximum Retail Price
   - pack_size: Packaging count string (e.g., "10 Tablets", "100 ml bottle", "15 Capsules")
   - is_prescription_required: true if Schedule H, Schedule H1, Rx, or prescription warning is present, else false
2. EXPLAIN GENERAL USAGE: Provide a concise 2-3 sentence patient-friendly medical explanation of what condition this medicine treats and how it works. Return this summary translated into three languages: English (en), Telugu (te), and Tamil (ta).

STRICT RULES:
- If a packaging detail (like batch_number or manufacturer) is missing or illegible, set its value to null.
- Output MUST be valid JSON matching the schema (no markdown fences).
`;

const MEDICINE_JSON_SCHEMA = {
  type: "object",
  properties: {
    brand_name: { type: "string", description: "Trade/Brand name" },
    generic_name: { type: "string", description: "Active chemical composition" },
    strength: { type: "string", description: "Dosage strength e.g. 650 mg" },
    medicine_form: {
      type: "string",
      enum: VALID_MEDICINE_FORMS
    },
    manufacturer: { type: "string", description: "Pharmaceutical company" },
    batch_number: { type: "string", description: "Batch number" },
    expiry_date: { type: "string", description: "Expiry date YYYY-MM or YYYY-MM-DD" },
    mrp: { type: "number", description: "MRP price" },
    pack_size: { type: "string", description: "Packaging size" },
    is_prescription_required: { type: "boolean" },
    general_usage: {
      type: "object",
      properties: {
        en: { type: "string", description: "English usage summary" },
        te: { type: "string", description: "Telugu usage summary" },
        ta: { type: "string", description: "Tamil usage summary" }
      },
      required: ["en", "te", "ta"]
    }
  },
  required: ["brand_name", "medicine_form", "general_usage"]
};

class HttpError extends Error {
  constructor(status, code, message, retryable = false) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryable = retryable;
  }
}

/**
 * Inspects file magic bytes to validate and determine whether the buffer is JPEG or PNG.
 */
export function detectSupportedImageMime(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 8) {
    return null;
  }
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "image/png";
  }
  return null;
}

const cleanAndParseJson = (text) => {
  if (!text) throw new Error("Empty response from AI Vision model.");
  let cleaned = String(text).trim();
  if (cleaned.startsWith("```json")) {
    cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
  } else if (cleaned.startsWith("```")) {
    cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
  }
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("AI response did not contain valid JSON.");
  }
};

function toNullableString(value) {
  if (value === null || value === undefined) return null;
  const str = String(value).trim();
  return str.length > 0 ? str : null;
}

function toNullableNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const num = typeof value === "number" ? value : Number(String(value).replace(/[^\d.]/g, ""));
  return Number.isFinite(num) ? num : null;
}

/**
 * Normalizes model outputs so downstream web/mobile clients receive consistent types
 * (e.g. coercing numeric pack_size from open-weight models to a string).
 */
export function normalizeMedicinePayload(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("AI response JSON was not an object.");
  }

  const rawForm = toNullableString(raw.medicine_form)?.toLowerCase() || "others";
  const medicineForm = VALID_MEDICINE_FORMS.includes(rawForm) ? rawForm : "others";

  const defaultUsage = {
    en: "This medicine is used as prescribed by your doctor for therapeutic treatment.",
    te: "ఈ మందు మీ వైద్యుడు సూచించిన విధంగా చికిత్సా అవసరాల కోసం ఉపయోగించబడుతుంది.",
    ta: "இந்த மருந்தை உங்கள் மருத்துவர் பரிந்துரைத்தபடி சிகிச்சை தேவைகளுக்காக பயன்படுத்தவும்."
  };

  let usage = raw.general_usage;
  if (typeof usage === "string" && usage.trim()) {
    const text = usage.trim();
    usage = { en: text, te: text, ta: text };
  } else if (usage && typeof usage === "object") {
    const en = toNullableString(usage.en) || defaultUsage.en;
    usage = {
      en,
      te: toNullableString(usage.te) || en,
      ta: toNullableString(usage.ta) || en
    };
  } else {
    usage = defaultUsage;
  }

  return {
    brand_name: toNullableString(raw.brand_name) || "",
    generic_name: toNullableString(raw.generic_name),
    strength: toNullableString(raw.strength),
    medicine_form: medicineForm,
    manufacturer: toNullableString(raw.manufacturer),
    batch_number: toNullableString(raw.batch_number),
    expiry_date: toNullableString(raw.expiry_date),
    mrp: toNullableNumber(raw.mrp),
    pack_size: toNullableString(raw.pack_size),
    is_prescription_required: Boolean(raw.is_prescription_required),
    general_usage: usage
  };
}

/**
 * Parses a single image file from a multipart/form-data request stream.
 */
function parseMultipartImage(req) {
  return new Promise((resolve, reject) => {
    const busboy = Busboy({
      headers: req.headers,
      limits: {
        files: 1,
        fileSize: MAX_IMAGE_BYTES
      }
    });

    let fileBuffer = null;
    let declaredMime = "";
    let fileLimitHit = false;
    let extraFilesHit = false;
    let settled = false;

    const fail = (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    busboy.on("file", (_fieldname, fileStream, info) => {
      declaredMime = (info?.mimeType || "").toLowerCase();
      const chunks = [];

      fileStream.on("data", (chunk) => {
        if (!fileLimitHit) {
          chunks.push(chunk);
        }
      });

      fileStream.on("limit", () => {
        fileLimitHit = true;
        fileStream.resume();
      });

      fileStream.on("end", () => {
        if (!fileLimitHit && chunks.length > 0) {
          fileBuffer = Buffer.concat(chunks);
        }
      });

      fileStream.on("error", (err) => fail(err));
    });

    busboy.on("filesLimit", () => {
      extraFilesHit = true;
    });

    busboy.on("error", (err) => {
      fail(new HttpError(400, "invalid_multipart", err.message || "Malformed multipart request"));
    });

    busboy.on("finish", () => {
      if (settled) return;

      if (extraFilesHit) {
        return fail(new HttpError(400, "too_many_files", "Upload exactly one image file per request."));
      }
      if (fileLimitHit) {
        return fail(
          new HttpError(
            413,
            "payload_too_large",
            "Image exceeds the 4 MB upload limit. Please crop tighter around the label or upload a new photo."
          )
        );
      }
      if (!fileBuffer || fileBuffer.length === 0) {
        return fail(new HttpError(400, "missing_image", "An image file is required in multipart/form-data."));
      }

      const detectedMime = detectSupportedImageMime(fileBuffer);
      if (!detectedMime) {
        return fail(
          new HttpError(
            415,
            "unsupported_media_type",
            `Unsupported image format${declaredMime ? ` (${declaredMime})` : ""}. Only JPEG and PNG images are supported.`
          )
        );
      }

      settled = true;
      resolve({ fileBuffer, mimeType: detectedMime });
    });

    req.pipe(busboy);
  });
}

async function withTimeout(promise, timeoutMs, label) {
  let timer;
  const timeoutPromise = new Promise((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${label} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

async function callGeminiModel(client, model, base64Data, mimeType, timeoutMs) {
  // Disable SDK internal 429/5XX retries so explicit errors fail over immediately without waiting for timeoutMs
  const interaction = await withTimeout(
    client.interactions.create(
      {
        model,
        store: false,
        generation_config: {
          thinking_level: "minimal"
        },
        input: [
          { type: "text", text: EXTRACTION_PROMPT },
          {
            type: "image",
            data: base64Data,
            mime_type: mimeType
          }
        ],
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: MEDICINE_JSON_SCHEMA
        }
      },
      {
        retries: { strategy: "none" },
        timeout_ms: timeoutMs
      }
    ),
    timeoutMs,
    `Gemini (${model})`
  );

  let rawText = interaction?.output_text;
  if (!rawText && Array.isArray(interaction?.steps)) {
    for (let i = interaction.steps.length - 1; i >= 0; i--) {
      const step = interaction.steps[i];
      if (step.type === "model_output" && Array.isArray(step.content)) {
        const textPart = step.content.find((c) => c.type === "text" && c.text);
        if (textPart) {
          rawText = textPart.text;
          break;
        }
      }
    }
  }

  if (!rawText) {
    throw new Error(`Gemini (${model}) completed without text output.`);
  }

  return normalizeMedicinePayload(cleanAndParseJson(rawText));
}

function getConfiguredFreeGeminiModels() {
  const raw = process.env.GEMINI_FREE_MODELS || process.env.GEMINI_MODELS;
  if (raw && raw.trim()) {
    return raw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  return DEFAULT_FREE_GEMINI_MODELS;
}

function buildFallbackPlan(freeApiKey, paidApiKey) {
  const plan = [];
  if (freeApiKey) {
    for (const model of getConfiguredFreeGeminiModels()) {
      plan.push({ tier: "free", apiKey: freeApiKey, model });
    }
  }
  if (paidApiKey) {
    const paidModel = (process.env.GEMINI_PAID_MODEL || "").trim() || DEFAULT_PAID_GEMINI_MODEL;
    plan.push({ tier: "paid", apiKey: paidApiKey, model: paidModel });
  }
  return plan;
}

/**
 * Factory for the Vercel extraction handler to support dependency injection in tests.
 */
export function createExtractHandler(options = {}) {
  const clientFactory =
    typeof options === "function"
      ? options
      : options.clientFactory || ((apiKey) => new GoogleGenAI({ apiKey }));
  const verifyToken =
    typeof options === "object" && typeof options.verifyToken === "function"
      ? options.verifyToken
      : verifyFirebaseIdToken;
  const clientsByKey = new Map();

  const getClientForKey = (apiKey) => {
    let client = clientsByKey.get(apiKey);
    if (!client) {
      client = clientFactory(apiKey);
      clientsByKey.set(apiKey, client);
    }
    return client;
  };

  return async function handler(req, res) {
    const origin = req.headers?.origin;
    const host = req.headers?.host;

    if (!isAllowedOrigin(origin, host)) {
      res.setHeader("Vary", "Origin");
      return res.status(403).json({
        error: "Origin not allowed.",
        code: "forbidden_origin",
        retryable: false
      });
    }

    if (origin) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept");

    if (req.method === "OPTIONS") {
      return res.status(200).end();
    }

    const freeApiKey = (process.env.GEMINI_API_KEY_FREE || process.env.GEMINI_API_KEY || "").trim();
    const paidApiKey = (process.env.GEMINI_API_KEY_PAID || "").trim();

    if (req.method === "GET") {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      for (const key of [freeApiKey, paidApiKey]) {
        if (key) {
          getClientForKey(key);
        }
      }
      return res.status(200).json({
        ok: true,
        status: "warm",
        timestamp: new Date().toISOString()
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed. Use GET or POST." });
    }

    const authHeader = req.headers?.authorization || req.headers?.Authorization || "";
    const bearerMatch = String(authHeader).match(/^Bearer\s+(.+)$/i);
    if (!bearerMatch || !bearerMatch[1].trim()) {
      return res.status(401).json({
        error: "Authentication required. Please sign in and try again.",
        code: "unauthorized",
        retryable: false
      });
    }

    let tokenPayload;
    try {
      tokenPayload = await verifyToken(bearerMatch[1].trim());
    } catch (authErr) {
      console.warn("[Vercel API] Token verification failed:", authErr.message);
      return res.status(401).json({
        error: "Session expired or invalid. Please sign in again.",
        code: "unauthorized",
        retryable: false
      });
    }

    const clientKey =
      tokenPayload?.sub ||
      String(req.headers?.["x-forwarded-for"] || req.socket?.remoteAddress || "anonymous")
        .split(",")[0]
        .trim();
    const rateStatus = checkRateLimit(clientKey);
    if (!rateStatus.allowed) {
      res.setHeader("Retry-After", String(rateStatus.retryAfterSec));
      return res.status(429).json({
        error: "Rate limit exceeded. Please wait before scanning again.",
        code: "rate_limited",
        retryable: true
      });
    }

    if (!freeApiKey && !paidApiKey) {
      return res.status(500).json({
        error: "Neither GEMINI_API_KEY_FREE nor GEMINI_API_KEY_PAID is configured in the environment."
      });
    }

    try {
      const contentType = String(req.headers?.["content-type"] || "").toLowerCase();
      if (!contentType.includes("multipart/form-data")) {
        throw new HttpError(
          415,
          "unsupported_media_type",
          "Request must use multipart/form-data with an image file."
        );
      }

      const parsed = await parseMultipartImage(req);
      const base64Data = parsed.fileBuffer.toString("base64");
      const mimeType = parsed.mimeType;

      const timeoutMs = Number(process.env.MODEL_TIMEOUT_MS) || DEFAULT_MODEL_TIMEOUT_MS;
      const fallbackPlan = buildFallbackPlan(freeApiKey, paidApiKey);

      // Ordered failover: Free (3.1-flash-lite -> 3.5-flash-lite) -> Paid (3.1-flash-lite)
      for (const step of fallbackPlan) {
        try {
          const client = getClientForKey(step.apiKey);
          const result = await callGeminiModel(client, step.model, base64Data, mimeType, timeoutMs);
          return res.status(200).json(result);
        } catch (err) {
          console.warn(`[Vercel API] Gemini ${step.tier} (${step.model}) failed:`, err.message);
        }
      }

      // All configured tiers failed -> tell user server issue (retry or add manually)
      throw new HttpError(
        503,
        "service_unavailable",
        "AI extraction service is currently busy or unavailable. Please retry or add medicine details manually.",
        true
      );
    } catch (error) {
      if (error instanceof HttpError) {
        console.error(`[Vercel API] Extraction failed (${error.status} ${error.code}):`, error.message);
        return res.status(error.status).json({
          error: error.message,
          code: error.code,
          retryable: error.retryable
        });
      }
      console.error("[Vercel API] Extraction failed:", error);
      return res.status(500).json({
        error: error.message || "Failed to extract medicine details",
        code: "extraction_failed",
        retryable: false
      });
    }
  };
}

export default createExtractHandler();
