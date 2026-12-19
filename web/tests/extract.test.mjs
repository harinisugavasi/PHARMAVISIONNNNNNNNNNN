import test from "node:test";
import assert from "node:assert/strict";
import { PassThrough } from "node:stream";
import {
  createExtractHandler,
  detectSupportedImageMime,
  normalizeMedicinePayload,
  DEFAULT_MODEL_TIMEOUT_MS,
  MAX_IMAGE_BYTES
} from "../api/extract.js";

function resetEnv() {
  delete process.env.GEMINI_API_KEY_FREE;
  delete process.env.GEMINI_API_KEY_PAID;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_FREE_MODELS;
  delete process.env.GEMINI_PAID_MODEL;
  delete process.env.GEMINI_MODELS;
  delete process.env.MODEL_TIMEOUT_MS;
}

function createMultipartRequest(
  fieldName,
  filename,
  mimeType,
  fileBuffer,
  { authToken = "test-firebase-token", extraHeaders = {} } = {}
) {
  const boundary = "----PharmaVisionTestBoundary12345";
  const header = Buffer.from(
    `--${boundary}\r\n` +
      `Content-Disposition: form-data; name="${fieldName}"; filename="${filename}"\r\n` +
      `Content-Type: ${mimeType}\r\n\r\n`,
    "utf8"
  );
  const footer = Buffer.from(`\r\n--${boundary}--\r\n`, "utf8");
  const payload = Buffer.concat([header, fileBuffer, footer]);

  const stream = new PassThrough();
  stream.method = "POST";
  stream.headers = {
    "content-type": `multipart/form-data; boundary=${boundary}`,
    "content-length": String(payload.length),
    ...(authToken ? { authorization: `Bearer ${authToken}` } : {}),
    ...extraHeaders
  };
  stream.end(payload);
  return stream;
}

const okVerifyToken = async () => ({ sub: "test-user-123" });

function createMockResponse() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    ended: false,
    setHeader(k, v) {
      this.headers[k] = v;
      return this;
    },
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(data) {
      this.body = data;
      this.ended = true;
      return this;
    },
    send(data) {
      this.body = data;
      this.ended = true;
      return this;
    },
    end() {
      this.ended = true;
      return this;
    }
  };
}

const SAMPLE_JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0xff, 0xd9]);
const SAMPLE_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);

test("DEFAULT_MODEL_TIMEOUT_MS is 17000ms", () => {
  assert.equal(DEFAULT_MODEL_TIMEOUT_MS, 17000);
});

test("detectSupportedImageMime identifies JPEG and PNG magic bytes", () => {
  assert.equal(detectSupportedImageMime(SAMPLE_JPEG), "image/jpeg");
  assert.equal(detectSupportedImageMime(SAMPLE_PNG), "image/png");
  assert.equal(detectSupportedImageMime(Buffer.from("not-an-image")), null);
});

test("normalizeMedicinePayload coerces numeric pack_size and guarantees general_usage keys", () => {
  const normalized = normalizeMedicinePayload({
    brand_name: "ZYLO MOX-500",
    medicine_form: "capsule",
    pack_size: 15,
    mrp: "123.65",
    general_usage: { en: "Antibiotic" }
  });
  assert.equal(normalized.pack_size, "15");
  assert.equal(normalized.mrp, 123.65);
  assert.equal(normalized.general_usage.te, "Antibiotic");
  assert.equal(normalized.general_usage.ta, "Antibiotic");
});

test("1. Free gemini-3.1-flash-lite succeeds -> short-circuits, disables SDK retries, and uses minimal stateless config", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  process.env.GEMINI_API_KEY_PAID = "paid-key";

  const calls = [];
  let capturedReqOptions = null;
  let capturedParams = null;

  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: (apiKey) => ({
      interactions: {
        create: async (params, reqOptions) => {
          calls.push({ apiKey, model: params.model });
          capturedParams = params;
          capturedReqOptions = reqOptions;
          return {
            output_text: JSON.stringify({
              brand_name: "ZYLO MOX-500",
              medicine_form: "capsule",
              pack_size: 15,
              general_usage: { en: "Antibiotic", te: "యాంటీబయాటిక్", ta: "ஆன்டிபயாடிக்" }
            })
          };
        }
      }
    })
  });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG);
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls, [{ apiKey: "free-key", model: "gemini-3.1-flash-lite" }]);
  assert.equal(capturedParams.store, false);
  assert.deepEqual(capturedParams.generation_config, { thinking_level: "minimal" });
  assert.deepEqual(capturedReqOptions, {
    retries: { strategy: "none" },
    timeout_ms: 17000
  });
  assert.equal(res.body.pack_size, "15");
});

test("2. Free 3.1-flash-lite fails (429) -> immediate failover to free 3.5-flash-lite without waiting for timeout", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  process.env.GEMINI_API_KEY_PAID = "paid-key";

  const calls = [];
  const start = Date.now();

  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: (apiKey) => ({
      interactions: {
        create: async (params) => {
          calls.push({ apiKey, model: params.model });
          if (calls.length === 1) {
            const err = new Error("429 Too Many Requests");
            err.status = 429;
            throw err;
          }
          return {
            output_text: JSON.stringify({
              brand_name: "Dolo 650",
              medicine_form: "tablet",
              general_usage: { en: "Fever", te: "జ్వరం", ta: "காய்ச்சல்" }
            })
          };
        }
      }
    })
  });

  const req = createMultipartRequest("image", "label.png", "image/png", SAMPLE_PNG);
  const res = createMockResponse();
  await handler(req, res);
  const elapsedMs = Date.now() - start;

  assert.equal(res.statusCode, 200);
  assert.ok(elapsedMs < 1000, `Expected immediate failover under 1000ms, got ${elapsedMs}ms`);
  assert.deepEqual(calls, [
    { apiKey: "free-key", model: "gemini-3.1-flash-lite" },
    { apiKey: "free-key", model: "gemini-3.5-flash-lite" }
  ]);
  assert.equal(res.body.brand_name, "Dolo 650");
});

test("3. Free 3.1 & 3.5 fail (503 / 429) -> switches to paid gemini-3.1-flash-lite", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  process.env.GEMINI_API_KEY_PAID = "paid-key";

  const calls = [];

  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: (apiKey) => ({
      interactions: {
        create: async (params) => {
          calls.push({ apiKey, model: params.model });
          if (apiKey === "free-key") {
            const err = new Error(params.model === "gemini-3.1-flash-lite" ? "503 unavailable" : "429 quota");
            err.status = params.model === "gemini-3.1-flash-lite" ? 503 : 429;
            throw err;
          }
          return {
            output_text: JSON.stringify({
              brand_name: "Okacet",
              medicine_form: "tablet",
              general_usage: { en: "Allergy", te: "అలర్జీ", ta: "ஒவ்வாமை" }
            })
          };
        }
      }
    })
  });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG);
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls, [
    { apiKey: "free-key", model: "gemini-3.1-flash-lite" },
    { apiKey: "free-key", model: "gemini-3.5-flash-lite" },
    { apiKey: "paid-key", model: "gemini-3.1-flash-lite" }
  ]);
  assert.equal(res.body.brand_name, "Okacet");
});

test("4. Silent hang on Tier 1 triggers timeout failover to Tier 2", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  process.env.GEMINI_API_KEY_PAID = "paid-key";
  process.env.MODEL_TIMEOUT_MS = "50";

  const calls = [];

  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: (apiKey) => ({
      interactions: {
        create: async (params) => {
          calls.push({ apiKey, model: params.model });
          if (calls.length === 1) {
            // Simulate silent hang longer than 50ms timeout
            return new Promise(() => {});
          }
          return {
            output_text: JSON.stringify({
              brand_name: "Mupiheal",
              medicine_form: "ointment",
              general_usage: { en: "Antibiotic", te: "యాంటీబయాటిక్", ta: "ஆன்டிபயாடிக்" }
            })
          };
        }
      }
    })
  });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG);
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls, [
    { apiKey: "free-key", model: "gemini-3.1-flash-lite" },
    { apiKey: "free-key", model: "gemini-3.5-flash-lite" }
  ]);
  assert.equal(res.body.brand_name, "Mupiheal");
});

test("5. All 3 tiers fail -> returns sanitized HTTP 503 retryable payload", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  process.env.GEMINI_API_KEY_PAID = "paid-key";

  const calls = [];

  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: (apiKey) => ({
      interactions: {
        create: async (params) => {
          calls.push({ apiKey, model: params.model });
          const err = new Error(`Raw internal upstream error for ${apiKey}`);
          err.status = 503;
          throw err;
        }
      }
    })
  });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG);
  const res = createMockResponse();
  await handler(req, res);

  assert.deepEqual(calls, [
    { apiKey: "free-key", model: "gemini-3.1-flash-lite" },
    { apiKey: "free-key", model: "gemini-3.5-flash-lite" },
    { apiKey: "paid-key", model: "gemini-3.1-flash-lite" }
  ]);
  assert.equal(res.statusCode, 503);
  assert.equal(res.body.code, "service_unavailable");
  assert.equal(res.body.retryable, true);
  assert.ok(!res.body.error.includes("free-key") && !res.body.error.includes("paid-key"));
  assert.ok(res.body.error.toLowerCase().includes("manually"));
});

test("returns 500 when no Gemini API key is configured", async () => {
  resetEnv();
  const handler = createExtractHandler({ verifyToken: okVerifyToken });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG);
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 500);
});

test("rejects unsupported file formats with 415", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  const handler = createExtractHandler({ verifyToken: okVerifyToken });

  const req = createMultipartRequest("image", "doc.txt", "text/plain", Buffer.from("plain text payload"));
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 415);
  assert.equal(res.body.code, "unsupported_media_type");
});

test("rejects multipart upload larger than 4 MB with 413", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  const handler = createExtractHandler({ verifyToken: okVerifyToken });

  const oversized = Buffer.concat([SAMPLE_JPEG, Buffer.alloc(MAX_IMAGE_BYTES + 1024)]);
  const req = createMultipartRequest("image", "huge.jpg", "image/jpeg", oversized);
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 413);
  assert.equal(res.body.code, "payload_too_large");
});

test("rejects non-multipart requests with 415", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  const handler = createExtractHandler({ verifyToken: okVerifyToken });

  const req = {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: "Bearer test-firebase-token"
    },
    body: { base64Data: SAMPLE_JPEG.toString("base64") }
  };
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 415);
  assert.equal(res.body.code, "unsupported_media_type");
});

test("GET /api/extract warms cached SDK clients and returns 200 no-store", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  process.env.GEMINI_API_KEY_PAID = "paid-key";

  const createdKeys = [];
  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: (apiKey) => {
      createdKeys.push(apiKey);
      return {
        interactions: {
          create: async () => ({
            output_text: JSON.stringify({
              brand_name: "Dolo 650",
              medicine_form: "tablet",
              general_usage: { en: "Fever", te: "జ్వరం", ta: "காய்ச்சல்" }
            })
          })
        }
      };
    }
  });

  const getReq = { method: "GET", headers: {} };
  const getRes = createMockResponse();
  await handler(getReq, getRes);

  assert.equal(getRes.statusCode, 200);
  assert.equal(getRes.headers["Cache-Control"], "no-store, no-cache, must-revalidate");
  assert.equal(getRes.body.ok, true);
  assert.equal(getRes.body.status, "warm");
  assert.deepEqual(createdKeys, ["free-key", "paid-key"]);

  // Subsequent POST reuses the warmed client without instantiating a new one
  const postReq = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG);
  const postRes = createMockResponse();
  await handler(postReq, postRes);
  assert.equal(postRes.statusCode, 200);
  assert.deepEqual(createdKeys, ["free-key", "paid-key"]);
});

test("unsupported HTTP methods return 405", async () => {
  resetEnv();
  const handler = createExtractHandler({ verifyToken: okVerifyToken });
  const req = { method: "PUT", headers: {} };
  const res = createMockResponse();
  await handler(req, res);
  assert.equal(res.statusCode, 405);
});

test("POST /api/extract rejects missing Authorization header with 401 without calling Gemini", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  let geminiCalled = false;
  const handler = createExtractHandler({
    verifyToken: okVerifyToken,
    clientFactory: () => {
      geminiCalled = true;
      return {};
    }
  });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG, {
    authToken: null
  });
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, "unauthorized");
  assert.equal(res.body.retryable, false);
  assert.equal(geminiCalled, false);
});

test("POST /api/extract rejects invalid/expired Firebase token with 401", async () => {
  resetEnv();
  process.env.GEMINI_API_KEY_FREE = "free-key";
  const handler = createExtractHandler({
    verifyToken: async () => {
      throw new Error("JWTExpired");
    }
  });

  const req = createMultipartRequest("image", "label.jpg", "image/jpeg", SAMPLE_JPEG, {
    authToken: "expired-token"
  });
  const res = createMockResponse();
  await handler(req, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.code, "unauthorized");
  assert.equal(res.body.retryable, false);
});

test("CORS rejects disallowed Origin with 403 and echoes allowlisted Origin", async () => {
  resetEnv();
  const handler = createExtractHandler({ verifyToken: okVerifyToken });

  const badReq = {
    method: "OPTIONS",
    headers: {
      origin: "https://evil-site.example.com",
      host: "thegit-69-pharma-vision.vercel.app"
    }
  };
  const badRes = createMockResponse();
  await handler(badReq, badRes);
  assert.equal(badRes.statusCode, 403);
  assert.equal(badRes.body.code, "forbidden_origin");

  const goodReq = {
    method: "OPTIONS",
    headers: {
      origin: "https://thegit-69-pharma-vision.vercel.app",
      host: "thegit-69-pharma-vision.vercel.app"
    }
  };
  const goodRes = createMockResponse();
  await handler(goodReq, goodRes);
  assert.equal(goodRes.statusCode, 200);
  assert.equal(goodRes.headers["Access-Control-Allow-Origin"], "https://thegit-69-pharma-vision.vercel.app");
  assert.equal(goodRes.headers["Vary"], "Origin");
});
