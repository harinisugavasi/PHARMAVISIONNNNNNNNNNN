import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = (__ENV.TARGET_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
const ENDPOINT_PATH = __ENV.API_ENDPOINT || "/";

export const options = {
  vus: Number(__ENV.K6_VUS || 100),
  duration: __ENV.K6_DURATION || "1m",
  thresholds: {
    http_req_failed: ["rate<0.05"],
    http_req_duration: ["p(95)<1500"]
  }
};

export default function () {
  const url = `${BASE_URL}${ENDPOINT_PATH.startsWith("/") ? ENDPOINT_PATH : `/${ENDPOINT_PATH}`}`;
  const res = http.get(url, { timeout: "10s" });

  check(res, {
    "status is 200": (r) => r.status === 200,
    "response time < 1500ms": (r) => r.timings.duration < 1500
  });

  sleep(0.2);
}
