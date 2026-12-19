import http from "k6/http";
import { check, sleep } from "k6";
import { Trend, Counter } from "k6/metrics";

const BASE_URL = (__ENV.TARGET_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
const MAX_FAIL_RATE = __ENV.K6_MAX_FAIL_RATE || "0.05";
const P95_THRESHOLD_MS = __ENV.K6_P95_MS || "1500";
const TEST_FIREBASE_ID_TOKEN = __ENV.TEST_FIREBASE_ID_TOKEN || "";

const extractGetDuration = new Trend("extract_get_duration", true);
const ttsGetDuration = new Trend("tts_get_duration", true);
const extractPostDuration = new Trend("extract_post_duration", true);
const authRejections = new Counter("auth_rejections");
const serverErrors = new Counter("server_errors");

export const options = {
  vus: Number(__ENV.K6_VUS || 100),
  duration: __ENV.K6_DURATION || "1m",
  thresholds: {
    http_req_failed: [`rate<${MAX_FAIL_RATE}`],
    http_req_duration: [`p(95)<${P95_THRESHOLD_MS}`]
  }
};

export default function () {
  // 1. Safe GET warmup/health check on /api/extract
  const extractGetRes = http.get(`${BASE_URL}/api/extract`, {
    tags: { endpoint: "GET /api/extract" },
    timeout: "10s"
  });
  extractGetDuration.add(extractGetRes.timings.duration);
  if (extractGetRes.status >= 500) serverErrors.add(1);
  check(extractGetRes, {
    "GET /api/extract responds (200 or 405)": (r) => r.status === 200 || r.status === 405
  });

  // 2. Safe validation check on /api/tts (missing text returns 400 locally without calling external TTS)
  const ttsRes = http.get(`${BASE_URL}/api/tts`, {
    tags: { endpoint: "GET /api/tts" },
    responseCallback: http.expectedStatuses(200, 400),
    timeout: "10s"
  });
  ttsGetDuration.add(ttsRes.timings.duration);
  if (ttsRes.status >= 500) serverErrors.add(1);
  check(ttsRes, {
    "GET /api/tts validates missing text with 400": (r) => r.status === 400
  });

  // 3. POST /api/extract — test auth guard (401) unless an explicit test token is provided
  const postHeaders = TEST_FIREBASE_ID_TOKEN
    ? { Authorization: `Bearer ${TEST_FIREBASE_ID_TOKEN}` }
    : {};
  const extractPostRes = http.post(
    `${BASE_URL}/api/extract`,
    JSON.stringify({ test: true }),
    {
      headers: { "Content-Type": "application/json", ...postHeaders },
      tags: { endpoint: "POST /api/extract" },
      responseCallback: http.expectedStatuses(200, 400, 401),
      timeout: "10s"
    }
  );
  extractPostDuration.add(extractPostRes.timings.duration);
  if (extractPostRes.status === 401) authRejections.add(1);
  if (extractPostRes.status >= 500) serverErrors.add(1);
  check(extractPostRes, {
    "POST /api/extract enforces auth or validates payload": (r) =>
      TEST_FIREBASE_ID_TOKEN ? r.status === 200 || r.status === 400 : r.status === 401
  });

  sleep(0.2);
}
