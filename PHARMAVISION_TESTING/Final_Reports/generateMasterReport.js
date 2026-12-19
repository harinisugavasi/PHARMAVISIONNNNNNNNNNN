const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");

const TESTING_ROOT = path.resolve(__dirname, "..");
const WEB_JSON = path.join(TESTING_ROOT, "WebE2E", "reports", "web-e2e-results.json");
const MOB_JSONL = path.join(TESTING_ROOT, "MobileAppium", "reports", ".wdio-results.jsonl");
const K6_JSON = path.join(TESTING_ROOT, "API_LoadTesting", "reports", "load-test-parsed.json");
const SEC_JSON = path.join(TESTING_ROOT, "SecurityAudit", "reports", "security-findings.json");
const MASTER_XLSX = path.join(__dirname, "PHARMAVISION_MASTER_TEST_REPORT.xlsx");
const HISTORY_JSON = path.join(__dirname, "execution-history.json");

function readJsonIfExists(p) {
  return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : null;
}

function readMobileResults() {
  if (!fs.existsSync(MOB_JSONL)) return null;
  const lines = fs
    .readFileSync(MOB_JSONL, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((l) => JSON.parse(l));
  return lines.length ? lines : null;
}

function styleHeader(row, hex = "1E3A8A") {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${hex}` } };
  row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  row.height = 24;
}

function autoFit(ws) {
  ws.columns.forEach((col) => {
    let w = 14;
    col.eachCell({ includeEmpty: true }, (c) => {
      const s = c.value == null ? "" : String(c.value);
      w = Math.max(w, Math.min(48, s.length + 4));
    });
    col.width = w;
  });
}

async function main() {
  const webData = readJsonIfExists(WEB_JSON);
  const mobRows = readMobileResults();
  const k6Data = readJsonIfExists(K6_JSON);
  const secData = readJsonIfExists(SEC_JSON);

  const wb = new ExcelJS.Workbook();
  wb.creator = "PHARMAVISION Master Reporter";
  wb.created = new Date();

  // 1. Overall Project Testing Summary
  const s1 = wb.addWorksheet("Overall Project Testing Summary", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.addRow(["Suite", "Execution Status", "Total / Items", "Passed", "Failed", "Notes"]);
  styleHeader(s1.getRow(1));

  s1.addRow([
    "Web Selenium E2E",
    webData ? "Executed" : "Not Executed",
    webData ? webData.total : 0,
    webData ? webData.passed : 0,
    webData ? webData.failed : 0,
    webData ? `Pass Rate: ${webData.passPct}%` : "No web-e2e-results.json found"
  ]);

  const mobPassed = mobRows ? mobRows.filter((r) => r.status === "Passed").length : 0;
  const mobFailed = mobRows ? mobRows.filter((r) => r.status === "Failed").length : 0;
  s1.addRow([
    "Mobile Appium E2E",
    mobRows ? "Executed" : "Not Executed",
    mobRows ? mobRows.length : 0,
    mobPassed,
    mobFailed,
    mobRows ? `Executed on ${mobRows[0].device || "Android"}` : "No .wdio-results.jsonl found"
  ]);

  s1.addRow([
    "API Load Testing (k6)",
    k6Data ? "Executed" : "Not Executed",
    k6Data ? k6Data.totalRequests : 0,
    k6Data && k6Data.failedThreshold && k6Data.latencyThreshold ? 1 : 0,
    k6Data && (!k6Data.failedThreshold || !k6Data.latencyThreshold) ? 1 : 0,
    k6Data ? `RPS=${k6Data.rps}, p95=${k6Data.p95Ms}ms` : "No load-test-parsed.json found"
  ]);

  s1.addRow([
    "Security Audit",
    secData ? "Executed" : "Not Executed",
    secData ? secData.totalFindings : 0,
    secData && secData.counts.Critical === 0 ? 1 : 0,
    secData ? secData.counts.Critical : 0,
    secData ? `Critical=${secData.counts.Critical}, High=${secData.counts.High}` : "No security-findings.json found"
  ]);
  autoFit(s1);

  // 2. Web Selenium Testing
  const s2 = wb.addWorksheet("Web Selenium Testing", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.addRow(["Test ID", "Module", "Category", "Scenario", "Status", "Duration (ms)", "Error"]);
  styleHeader(s2.getRow(1));
  if (webData && webData.results) {
    webData.results.forEach((r) =>
      s2.addRow([r.testId, r.module, r.category, r.scenario, r.status, r.durationMs, r.errorMessage || ""])
    );
  } else {
    s2.addRow(["-", "WebE2E", "-", "Not Executed", "Not Executed", 0, ""]);
  }
  autoFit(s2);

  // 3. Mobile Appium Testing
  const s3 = wb.addWorksheet("Mobile Appium Testing", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.addRow(["Test ID", "Module", "Scenario", "Device", "Status", "Duration (ms)", "Error"]);
  styleHeader(s3.getRow(1));
  if (mobRows) {
    mobRows.forEach((r, i) =>
      s3.addRow([r.testId || `MOB-${i + 1}`, r.module, r.scenario, r.device, r.status, r.durationMs, r.errorDetails || ""])
    );
  } else {
    s3.addRow(["-", "MobileAppium", "Not Executed", "-", "Not Executed", 0, ""]);
  }
  autoFit(s3);

  // 4. API Performance Testing
  const s4 = wb.addWorksheet("API Performance Testing", { views: [{ state: "frozen", ySplit: 1 }] });
  s4.addRow(["Metric", "Value"]);
  styleHeader(s4.getRow(1), "0F766E");
  if (k6Data) {
    Object.entries(k6Data).forEach(([k, v]) => s4.addRow([k, String(v)]));
  } else {
    s4.addRow(["Status", "Not Executed"]);
  }
  autoFit(s4);

  // 5. Security Analysis
  const s5 = wb.addWorksheet("Security Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s5.addRow(["ID", "Severity", "Category", "File", "Title", "Recommendation"]);
  styleHeader(s5.getRow(1), "4338CA");
  if (secData && secData.findings) {
    secData.findings.forEach((f) => s5.addRow([f.id, f.severity, f.category, f.file, f.title, f.recommendation]));
  } else {
    s5.addRow(["-", "N/A", "N/A", "-", "Not Executed", "-"]);
  }
  autoFit(s5);

  // 6. Module-wise Analysis
  const s6 = wb.addWorksheet("Module-wise Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s6.addRow(["Source", "Module", "Total", "Passed", "Failed"]);
  styleHeader(s6.getRow(1));
  const modAgg = new Map();
  const addMod = (src, mod, status) => {
    const key = `${src}::${mod}`;
    if (!modAgg.has(key)) modAgg.set(key, { src, mod, total: 0, passed: 0, failed: 0 });
    const e = modAgg.get(key);
    e.total += 1;
    if (status === "Passed") e.passed += 1;
    if (status === "Failed") e.failed += 1;
  };
  if (webData && webData.results) webData.results.forEach((r) => addMod("Web", r.module, r.status));
  if (mobRows) mobRows.forEach((r) => addMod("Mobile", r.module, r.status));
  for (const e of modAgg.values()) {
    s6.addRow([e.src, e.mod, e.total, e.passed, e.failed]);
  }
  autoFit(s6);

  // 7. Failure Analysis
  const s7 = wb.addWorksheet("Failure Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s7.addRow(["Source", "Test ID", "Module", "Scenario", "Error", "Screenshot"]);
  styleHeader(s7.getRow(1), "991B1B");
  const allFailures = [
    ...(webData && webData.results ? webData.results.filter((r) => r.status === "Failed").map((r) => ["Web", r.testId, r.module, r.scenario, r.errorMessage, r.screenshotPath]) : []),
    ...(mobRows ? mobRows.filter((r) => r.status === "Failed").map((r) => ["Mobile", r.testId, r.module, r.scenario, r.errorDetails, r.screenshotPath]) : [])
  ];
  if (allFailures.length === 0) {
    s7.addRow(["All", "None", "N/A", "No failures across executed suites", "", ""]);
  } else {
    allFailures.forEach((row) => s7.addRow(row));
  }
  autoFit(s7);

  // 8. Test Execution History
  const s8 = wb.addWorksheet("Test Execution History", { views: [{ state: "frozen", ySplit: 1 }] });
  s8.addRow(["Run Timestamp", "Web Executed", "Mobile Executed", "Load Executed", "Security Executed"]);
  styleHeader(s8.getRow(1), "334155");
  const history = readJsonIfExists(HISTORY_JSON) || [];
  history.push({
    timestamp: new Date().toISOString(),
    web: Boolean(webData),
    mobile: Boolean(mobRows),
    load: Boolean(k6Data),
    security: Boolean(secData)
  });
  fs.writeFileSync(HISTORY_JSON, JSON.stringify(history.slice(-50), null, 2), "utf8");
  history.forEach((h) => s8.addRow([h.timestamp, String(h.web), String(h.mobile), String(h.load), String(h.security)]));
  autoFit(s8);

  await wb.xlsx.writeFile(MASTER_XLSX);
  console.log(`[MasterReporter] Generated ${MASTER_XLSX}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
