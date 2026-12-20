const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");

const TESTING_ROOT = path.resolve(__dirname, "..");
const ARTIFACTS_DIR = path.join(__dirname, "collected_artifacts");

function findFileRecursively(dir, targetFileName) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === "node_modules") continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isFile() && entry.name === targetFileName) {
      return fullPath;
    }
    if (entry.isDirectory()) {
      const found = findFileRecursively(fullPath, targetFileName);
      if (found) return found;
    }
  }
  return null;
}

function resolveReportFile(artifactSubdir, relPathInTesting) {
  const fileName = path.basename(relPathInTesting);
  const artifactRoot = path.join(ARTIFACTS_DIR, artifactSubdir);
  const directCandidate = path.join(artifactRoot, fileName);
  if (fs.existsSync(directCandidate)) return directCandidate;

  const nestedReportsCandidate = path.join(artifactRoot, "reports", fileName);
  if (fs.existsSync(nestedReportsCandidate)) return nestedReportsCandidate;

  // Safe recursive lookup strictly scoped to this module's artifact directory
  const recursiveCandidate = findFileRecursively(artifactRoot, fileName);
  if (recursiveCandidate) return recursiveCandidate;

  const fromLocal = path.join(TESTING_ROOT, relPathInTesting);
  if (fs.existsSync(fromLocal)) return fromLocal;
  return null;
}

function readJsonIfExists(p) {
  if (!p || !fs.existsSync(p)) return null;
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return null;
  }
}

function readMobileResults(p) {
  if (!p || !fs.existsSync(p)) return null;
  try {
    const raw = fs.readFileSync(p, "utf8");
    if (p.endsWith(".json")) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed.results) && parsed.results.length ? parsed.results : null;
    }
    const lines = raw
      .split(/\r?\n/)
      .filter(Boolean)
      .map((l) => JSON.parse(l));
    return lines.length ? lines : null;
  } catch {
    return null;
  }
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
      w = Math.max(w, Math.min(50, s.length + 4));
    });
    col.width = w;
  });
}

function computeSuiteStatus(total, passed, failed, hasData, blocked = false) {
  if (blocked) return "BLOCKED";
  if (!hasData || total === 0) return "NOT EXECUTED";
  if (failed === 0 && passed === total) return "PASSED";
  if (passed > 0 && failed > 0) return "PARTIALLY PASSED";
  return "FAILED";
}

async function main() {
  const webPath = resolveReportFile("web-e2e-reports", "WebE2E/reports/web-e2e-results.json");
  const mobPath =
    resolveReportFile("mobile-appium-reports", "MobileAppium/reports/mobile-e2e-results.json") ||
    resolveReportFile("mobile-appium-reports", "MobileAppium/reports/.wdio-results.jsonl");
  const k6Path = resolveReportFile("api-load-test-reports", "API_LoadTesting/reports/load-test-parsed.json");
  const secPath = resolveReportFile("security-audit-reports", "SecurityAudit/reports/security-findings.json");

  const webData = readJsonIfExists(webPath);
  const mobRows = readMobileResults(mobPath);
  const k6Data = readJsonIfExists(k6Path);
  const secData = readJsonIfExists(secPath);

  const webTotal = webData ? Number(webData.total || 0) : 0;
  const webPassed = webData ? Number(webData.passed || 0) : 0;
  const webFailed = webData ? Number(webData.failed || 0) : 0;
  const webStatus = computeSuiteStatus(webTotal, webPassed, webFailed, Boolean(webData));

  const mobTotal = mobRows ? mobRows.length : 0;
  const mobPassed = mobRows ? mobRows.filter((r) => r.status === "Passed").length : 0;
  const mobFailed = mobRows ? mobRows.filter((r) => r.status === "Failed").length : 0;
  const mobStatus = computeSuiteStatus(mobTotal, mobPassed, mobFailed, Boolean(mobRows));

  let k6Status = "NOT EXECUTED";
  if (k6Data) {
    if (k6Data.failedThreshold && k6Data.latencyThreshold) k6Status = "PASSED";
    else if (k6Data.failedThreshold || k6Data.latencyThreshold) k6Status = "PARTIALLY PASSED";
    else k6Status = "FAILED";
  }

  let secStatus = "NOT EXECUTED";
  if (secData) {
    if (secData.counts.Critical > 0) secStatus = "FAILED";
    else if (secData.counts.High > 0) secStatus = "PARTIALLY PASSED";
    else secStatus = "PASSED";
  }

  const masterXlsx = path.join(__dirname, "PHARMAVISION_MASTER_TEST_REPORT.xlsx");
  const masterHtml = path.join(__dirname, "PHARMAVISION_MASTER_TEST_REPORT.html");
  const executedAt = new Date().toISOString();
  const runId = process.env.GITHUB_RUN_ID || "local";
  const commitSha = process.env.REPORT_COMMIT_SHA || process.env.GITHUB_SHA || "local";
  const refName = process.env.REPORT_BRANCH || process.env.GITHUB_REF_NAME || "fix/ci-testing-repair";

  const wb = new ExcelJS.Workbook();
  wb.creator = "PHARMAVISION Master Reporter";
  wb.created = new Date();

  // 1. Overall Summary
  const s1 = wb.addWorksheet("Overall Summary", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.addRow(["Module", "Status", "Total", "Passed", "Failed", "Notes"]);
  styleHeader(s1.getRow(1));
  s1.addRow([
    "Web Selenium E2E",
    webStatus,
    webTotal,
    webPassed,
    webFailed,
    webData ? `Pass Rate: ${webData.passPct}%` : "Artifact web-e2e-results.json missing"
  ]);
  s1.addRow([
    "Mobile Appium E2E",
    mobStatus,
    mobTotal,
    mobPassed,
    mobFailed,
    mobRows ? `Device: ${mobRows[0].device || "Android"}` : "Artifact .wdio-results.jsonl missing"
  ]);
  s1.addRow([
    "API Load Testing (k6)",
    k6Status,
    k6Data ? k6Data.totalRequests : 0,
    k6Status === "PASSED" ? 1 : 0,
    k6Status === "FAILED" ? 1 : 0,
    k6Data ? `RPS=${k6Data.rps}, p95=${k6Data.p95Ms}ms` : "Artifact load-test-parsed.json missing"
  ]);
  s1.addRow([
    "Security Audit",
    secStatus,
    secData ? secData.totalFindings : 0,
    secStatus === "PASSED" ? 1 : 0,
    secData ? secData.counts.Critical : 0,
    secData
      ? `Confirmed=${secData.confirmedCount || 0}, Potential=${secData.potentialCount || 0}`
      : "Artifact security-findings.json missing"
  ]);
  autoFit(s1);

  // 2. Web E2E Results
  const s2 = wb.addWorksheet("Web E2E Results", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.addRow(["Test ID", "Module", "Category", "Scenario", "Status", "Duration (ms)", "Error"]);
  styleHeader(s2.getRow(1));
  if (webData && Array.isArray(webData.results) && webData.results.length > 0) {
    webData.results.forEach((r) =>
      s2.addRow([r.testId, r.module, r.category, r.scenario, r.status, r.durationMs, r.errorMessage || ""])
    );
  } else {
    s2.addRow(["-", "WebE2E", "-", "No executed Web E2E results found", webStatus, 0, ""]);
  }
  autoFit(s2);

  // 3. Mobile Appium Results
  const s3 = wb.addWorksheet("Mobile Appium Results", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.addRow(["Test ID", "Module", "Scenario", "Device", "Status", "Duration (ms)", "Error"]);
  styleHeader(s3.getRow(1));
  if (mobRows) {
    mobRows.forEach((r, i) =>
      s3.addRow([r.testId || `MOB-${i + 1}`, r.module, r.scenario, r.device, r.status, r.durationMs, r.errorDetails || ""])
    );
  } else {
    s3.addRow(["-", "MobileAppium", "No executed Mobile Appium results found", "-", mobStatus, 0, ""]);
  }
  autoFit(s3);

  // 4. API Load Testing
  const s4 = wb.addWorksheet("API Load Testing", { views: [{ state: "frozen", ySplit: 1 }] });
  s4.addRow(["Metric", "Value"]);
  styleHeader(s4.getRow(1), "0F766E");
  if (k6Data) {
    s4.addRow(["Status", k6Status]);
    Object.entries(k6Data).forEach(([k, v]) =>
      s4.addRow([k, typeof v === "object" ? JSON.stringify(v) : String(v)])
    );
  } else {
    s4.addRow(["Status", "NOT EXECUTED"]);
  }
  autoFit(s4);

  // 5. Security Audit
  const s5 = wb.addWorksheet("Security Audit", { views: [{ state: "frozen", ySplit: 1 }] });
  s5.addRow(["ID", "Severity", "Classification", "Category", "File", "Title", "Recommendation"]);
  styleHeader(s5.getRow(1), "4338CA");
  if (secData && Array.isArray(secData.findings)) {
    secData.findings.forEach((f) =>
      s5.addRow([f.id, f.severity, f.classification || "-", f.category, f.file, f.title, f.recommendation])
    );
  } else {
    s5.addRow(["-", "N/A", "N/A", "N/A", "-", "NOT EXECUTED", "-"]);
  }
  autoFit(s5);

  // 6. Module-wise Analysis
  const s6 = wb.addWorksheet("Module-wise Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s6.addRow(["Source", "Module", "Total", "Passed", "Failed", "Status"]);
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
  if (modAgg.size === 0) {
    s6.addRow(["All", "None", 0, 0, 0, "NOT EXECUTED"]);
  } else {
    for (const e of modAgg.values()) {
      s6.addRow([e.src, e.mod, e.total, e.passed, e.failed, computeSuiteStatus(e.total, e.passed, e.failed, true)]);
    }
  }
  autoFit(s6);

  // 7. Failure Analysis
  const s7 = wb.addWorksheet("Failure Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s7.addRow(["Source", "Test ID", "Module", "Scenario", "Error", "Screenshot"]);
  styleHeader(s7.getRow(1), "991B1B");
  const allFailures = [
    ...(webData && webData.results
      ? webData.results
          .filter((r) => r.status === "Failed")
          .map((r) => ["Web", r.testId, r.module, r.scenario, r.errorMessage, r.screenshotPath])
      : []),
    ...(mobRows
      ? mobRows
          .filter((r) => r.status === "Failed")
          .map((r) => ["Mobile", r.testId, r.module, r.scenario, r.errorDetails, r.screenshotPath])
      : [])
  ];
  if (allFailures.length === 0) {
    s7.addRow(["All", "None", "N/A", "No failures recorded in available artifacts", "", ""]);
  } else {
    allFailures.forEach((row) => s7.addRow(row));
  }
  autoFit(s7);

  // 8. Execution Details
  const s8 = wb.addWorksheet("Execution Details", { views: [{ state: "frozen", ySplit: 1 }] });
  s8.addRow(["Property", "Value"]);
  styleHeader(s8.getRow(1), "334155");
  s8.addRow(["Generated At", executedAt]);
  s8.addRow(["GitHub Run ID", runId]);
  s8.addRow(["Commit SHA", commitSha]);
  s8.addRow(["Branch / Ref", refName]);
  s8.addRow(["Web E2E Artifact Source", webPath || "Missing (NOT EXECUTED)"]);
  s8.addRow(["Mobile Appium Artifact Source", mobPath || "Missing (NOT EXECUTED)"]);
  s8.addRow(["API Load Test Artifact Source", k6Path || "Missing (NOT EXECUTED)"]);
  s8.addRow(["Security Audit Artifact Source", secPath || "Missing (NOT EXECUTED)"]);
  autoFit(s8);

  await wb.xlsx.writeFile(masterXlsx);
  console.log(`[MasterReporter] Generated ${masterXlsx}`);

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>PHARMAVISION Master Test Report</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-bottom: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; }
    .meta { color: #94a3b8; margin-bottom: 20px; font-size: 0.9rem; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; margin-top: 20px; }
    th, td { padding: 10px; border-bottom: 1px solid #334155; text-align: left; }
    th { background: #020617; }
  </style>
</head>
<body>
  <h1>PHARMAVISION — Master QA & Security Report</h1>
  <div class="meta">Run ID: ${runId} | Commit: ${commitSha} | Branch: ${refName} | Generated: ${executedAt}</div>
  <div class="grid">
    <div class="card"><div>Web Selenium E2E</div><h2>${webStatus}</h2><div>${webPassed}/${webTotal} passed</div></div>
    <div class="card"><div>Mobile Appium E2E</div><h2>${mobStatus}</h2><div>${mobPassed}/${mobTotal} passed</div></div>
    <div class="card"><div>API Load Testing (k6)</div><h2>${k6Status}</h2><div>${k6Data ? `${k6Data.rps} RPS | p95 ${k6Data.p95Ms}ms` : "No artifact"}</div></div>
    <div class="card"><div>Security Audit</div><h2>${secStatus}</h2><div>${secData ? `${secData.totalFindings} findings` : "No artifact"}</div></div>
  </div>
  <div class="card" style="max-width:520px"><canvas id="masterChart"></canvas></div>
  <script>
    new Chart(document.getElementById("masterChart"), {
      type: "bar",
      data: {
        labels: ["Web E2E Passed", "Web E2E Failed", "Mobile Passed", "Mobile Failed"],
        datasets: [{
          label: "Test Counts",
          data: [${webPassed}, ${webFailed}, ${mobPassed}, ${mobFailed}],
          backgroundColor: ["#10b981", "#ef4444", "#3b82f6", "#f97316"]
        }]
      }
    });
  </script>
</body>
</html>`;
  fs.writeFileSync(masterHtml, html, "utf8");
  console.log(`[MasterReporter] Generated ${masterHtml}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
