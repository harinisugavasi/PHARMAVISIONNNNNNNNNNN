const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");

const SUMMARY_PATH = path.resolve(
  __dirname,
  "..",
  "reports",
  process.env.K6_SUMMARY_FILE || "summary.json"
);
const EXCEL_OUT = path.resolve(__dirname, "..", "reports", "api-load-test-report.xlsx");
const HTML_OUT = path.resolve(__dirname, "..", "reports", "api-load-test-report.html");
const PARSED_JSON_OUT = path.resolve(__dirname, "..", "reports", "load-test-parsed.json");

/**
 * Defensive metric extractor supporting both nested (metric.values[key]) and flat (metric[key]) k6 JSON schemas.
 */
function getMetricValue(metricObj, key, fallback = 0) {
  if (!metricObj || typeof metricObj !== "object") return fallback;
  if (metricObj.values && typeof metricObj.values === "object" && metricObj.values[key] !== undefined) {
    return Number(metricObj.values[key]);
  }
  if (metricObj[key] !== undefined) {
    return Number(metricObj[key]);
  }
  return fallback;
}

function styleHeader(row, hex = "1E3A8A") {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${hex}` } };
  row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  row.height = 24;
}

function autoFit(ws) {
  ws.columns.forEach((col) => {
    let w = 16;
    col.eachCell({ includeEmpty: true }, (c) => {
      const s = c.value == null ? "" : String(c.value);
      w = Math.max(w, Math.min(48, s.length + 4));
    });
    col.width = w;
  });
}

async function main() {
  if (!fs.existsSync(SUMMARY_PATH)) {
    throw new Error(`k6 summary.json not found at ${SUMMARY_PATH}`);
  }

  const raw = JSON.parse(fs.readFileSync(SUMMARY_PATH, "utf8"));
  const metrics = raw.metrics || {};

  const rps = Number(getMetricValue(metrics.http_reqs, "rate", 0).toFixed(2));
  const totalRequests = Math.round(getMetricValue(metrics.http_reqs, "count", 0));
  const avgMs = Number(getMetricValue(metrics.http_req_duration, "avg", 0).toFixed(2));
  const minMs = Number(getMetricValue(metrics.http_req_duration, "min", 0).toFixed(2));
  const maxMs = Number(getMetricValue(metrics.http_req_duration, "max", 0).toFixed(2));
  const p95Ms = Number(getMetricValue(metrics.http_req_duration, "p(95)", 0).toFixed(2));
  const failRate = getMetricValue(metrics.http_req_failed, "rate", 0);
  const failPct = Number((failRate * 100).toFixed(2));
  const checksObj = metrics.checks || {};
  const checkPasses = Number(checksObj.passes ?? checksObj.values?.passes ?? 0);
  const checkFails = Number(checksObj.fails ?? checksObj.values?.fails ?? 0);
  const checkRate =
    checksObj.rate !== undefined
      ? Number(checksObj.rate)
      : checksObj.values?.rate !== undefined
      ? Number(checksObj.values.rate)
      : checksObj.value !== undefined
      ? Number(checksObj.value)
      : checkPasses + checkFails > 0
      ? checkPasses / (checkPasses + checkFails)
      : 0;
  const checkPct = Number((checkRate * 100).toFixed(2));

  const endpoints = {
    "GET /api/extract": {
      avgMs: Number(getMetricValue(metrics.extract_get_duration, "avg", 0).toFixed(2)),
      p95Ms: Number(getMetricValue(metrics.extract_get_duration, "p(95)", 0).toFixed(2)),
      maxMs: Number(getMetricValue(metrics.extract_get_duration, "max", 0).toFixed(2))
    },
    "GET /api/tts": {
      avgMs: Number(getMetricValue(metrics.tts_get_duration, "avg", 0).toFixed(2)),
      p95Ms: Number(getMetricValue(metrics.tts_get_duration, "p(95)", 0).toFixed(2)),
      maxMs: Number(getMetricValue(metrics.tts_get_duration, "max", 0).toFixed(2))
    },
    "POST /api/extract": {
      avgMs: Number(getMetricValue(metrics.extract_post_duration, "avg", 0).toFixed(2)),
      p95Ms: Number(getMetricValue(metrics.extract_post_duration, "p(95)", 0).toFixed(2)),
      maxMs: Number(getMetricValue(metrics.extract_post_duration, "max", 0).toFixed(2))
    }
  };
  const authRejectionCount = Math.round(getMetricValue(metrics.auth_rejections, "count", 0));
  const serverErrorCount = Math.round(getMetricValue(metrics.server_errors, "count", 0));

  const failedThreshold = failRate < Number(process.env.K6_MAX_FAIL_RATE || 0.05);
  const latencyThreshold = p95Ms < Number(process.env.K6_P95_MS || 1500);

  const parsedSummary = {
    vus: Number(process.env.K6_VUS || 100),
    duration: process.env.K6_DURATION || "1m",
    targetUrl: process.env.TARGET_URL || "http://127.0.0.1:5173",
    testedEndpoints: Object.keys(endpoints),
    endpoints,
    authRejectionCount,
    serverErrorCount,
    rps,
    totalRequests,
    avgMs,
    minMs,
    maxMs,
    p95Ms,
    failPct,
    checkPct,
    failedThreshold,
    latencyThreshold,
    executedAt: new Date().toISOString()
  };

  fs.mkdirSync(path.dirname(EXCEL_OUT), { recursive: true });
  fs.writeFileSync(PARSED_JSON_OUT, JSON.stringify(parsedSummary, null, 2), "utf8");

  const wb = new ExcelJS.Workbook();
  wb.creator = "PHARMAVISION Load Testing";
  wb.created = new Date();

  // 1. Performance Summary
  const s1 = wb.addWorksheet("Performance Summary", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.addRow(["Metric", "Value", "Unit / Notes"]);
  styleHeader(s1.getRow(1));
  s1.addRow(["Target URL", parsedSummary.targetUrl, "Configured k6 target"]);
  s1.addRow(["Virtual Users", parsedSummary.vus, "Concurrent VUs"]);
  s1.addRow(["Test Duration", parsedSummary.duration, "Continuous baseline window"]);
  s1.addRow(["Requests Per Second (RPS)", rps, "req/sec"]);
  s1.addRow(["Total Requests Sent", totalRequests, "HTTP requests"]);
  s1.addRow(["Average Response Time", avgMs, "ms"]);
  s1.addRow(["Minimum Response Time", minMs, "ms"]);
  s1.addRow(["Maximum Response Time", maxMs, "ms"]);
  s1.addRow(["p95 Response Time", p95Ms, "ms (Threshold < 1500ms)"]);
  s1.addRow(["Request Failure Rate", `${failPct}%`, "Threshold < 5%"]);
  s1.addRow(["Checks Pass Rate", `${checkPct}%`, "k6 assertions"]);
  autoFit(s1);

  // 2. Request Statistics
  const s2 = wb.addWorksheet("Request Statistics", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.addRow(["Metric Name", "Count / Rate", "Details"]);
  styleHeader(s2.getRow(1));
  s2.addRow(["http_reqs (count)", totalRequests, "Total completed requests"]);
  s2.addRow(["http_reqs (rate)", rps, "Requests per second"]);
  s2.addRow(["iterations", Math.round(getMetricValue(metrics.iterations, "count", 0)), "Total VU iterations"]);
  s2.addRow(["vus_max", Math.round(getMetricValue(metrics.vus_max, "max", parsedSummary.vus)), "Peak virtual users"]);
  s2.addRow(["auth_rejections (401)", authRejectionCount, "Expected unauthenticated POST /api/extract rejections"]);
  s2.addRow(["server_errors (5xx)", serverErrorCount, "Unexpected HTTP 5xx responses"]);
  Object.entries(endpoints).forEach(([ep, epStats]) => {
    s2.addRow([ep, `avg=${epStats.avgMs}ms`, `p95=${epStats.p95Ms}ms, max=${epStats.maxMs}ms`]);
  });
  autoFit(s2);

  // 3. Response Time Analysis
  const s3 = wb.addWorksheet("Response Time Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.addRow(["Statistic", "Duration (ms)"]);
  styleHeader(s3.getRow(1), "0F766E");
  s3.addRow(["Min", minMs]);
  s3.addRow(["Average", avgMs]);
  s3.addRow(["Median (med)", Number(getMetricValue(metrics.http_req_duration, "med", 0).toFixed(2))]);
  s3.addRow(["p(90)", Number(getMetricValue(metrics.http_req_duration, "p(90)", 0).toFixed(2))]);
  s3.addRow(["p(95)", p95Ms]);
  s3.addRow(["Max", maxMs]);
  autoFit(s3);

  // 4. Threshold Results
  const s4 = wb.addWorksheet("Threshold Results", { views: [{ state: "frozen", ySplit: 1 }] });
  s4.addRow(["Threshold", "Rule", "Observed", "Status"]);
  styleHeader(s4.getRow(1), "4338CA");
  s4.addRow(["http_req_failed", "rate < 0.05 (5%)", `${failPct}%`, failedThreshold ? "PASS" : "FAIL"]);
  s4.addRow(["http_req_duration", "p(95) < 1500ms", `${p95Ms}ms`, latencyThreshold ? "PASS" : "FAIL"]);
  autoFit(s4);

  // 5. Failure Analysis
  const s5 = wb.addWorksheet("Failure Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s5.addRow(["Failure Metric", "Observed Value", "Status"]);
  styleHeader(s5.getRow(1), "991B1B");
  s5.addRow(["HTTP Request Failure Rate", `${failPct}%`, failedThreshold ? "Within SLA (<5%)" : "Exceeded SLA"]);
  s5.addRow(["Failed Checks %", `${Number((100 - checkPct).toFixed(2))}%`, checkPct >= 95 ? "Healthy" : "Needs Investigation"]);
  autoFit(s5);

  await wb.xlsx.writeFile(EXCEL_OUT);
  console.log(`[k6Parser] Saved Excel report: ${EXCEL_OUT}`);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>PHARMAVISION k6 Load Test Report</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; }
  </style>
</head>
<body>
  <h1>PHARMAVISION — Baseline Load Test Report (${parsedSummary.vus} VUs / ${parsedSummary.duration})</h1>
  <div class="grid">
    <div class="card"><div>RPS</div><h2>${rps} req/s</h2></div>
    <div class="card"><div>Total Requests</div><h2>${totalRequests}</h2></div>
    <div class="card"><div>Avg Latency</div><h2>${avgMs} ms</h2></div>
    <div class="card"><div>Min / Max</div><h2>${minMs} / ${maxMs} ms</h2></div>
    <div class="card"><div>p95 Latency</div><h2>${p95Ms} ms</h2></div>
    <div class="card"><div>Failure Rate</div><h2>${failPct}%</h2></div>
  </div>
  <div class="card" style="max-width:600px"><canvas id="latencyChart"></canvas></div>
  <script>
    new Chart(document.getElementById("latencyChart"), {
      type: "bar",
      data: {
        labels: ["Min", "Average", "p95", "Max"],
        datasets: [{ label: "Response Time (ms)", data: [${minMs}, ${avgMs}, ${p95Ms}, ${maxMs}], backgroundColor: ["#10b981", "#3b82f6", "#f59e0b", "#ef4444"] }]
      }
    });
  </script>
</body>
</html>`;
  fs.writeFileSync(HTML_OUT, html, "utf8");
  console.log(`[k6Parser] Saved HTML report: ${HTML_OUT}`);

  if (process.env.GITHUB_STEP_SUMMARY) {
    const md = `## PHARMAVISION k6 Baseline Load Test (${parsedSummary.vus} VUs / ${parsedSummary.duration})

| Metric | Value | Threshold |
| --- | --- | --- |
| **Requests / sec (RPS)** | ${rps} req/s | - |
| **Total Requests** | ${totalRequests} | - |
| **Avg / Min / Max** | ${avgMs}ms / ${minMs}ms / ${maxMs}ms | - |
| **p95 Response Time** | ${p95Ms} ms | < 1500ms (${latencyThreshold ? "PASS" : "FAIL"}) |
| **Failure Rate** | ${failPct}% | < 5% (${failedThreshold ? "PASS" : "FAIL"}) |
| **Check Pass Rate** | ${checkPct}% | - |
`;
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md, "utf8");
  }
}

main().catch((err) => {
  console.error("[k6Parser] Error:", err);
  process.exit(1);
});
