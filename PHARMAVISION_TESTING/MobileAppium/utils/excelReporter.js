const fs = require("fs");
const path = require("path");
const ExcelJS = require("exceljs");
const appiumCfg = require("../config/appium.config");
const { generateMobileHtmlReport } = require("./htmlReportGenerator");

function initResultsStore() {
  fs.mkdirSync(appiumCfg.PATHS.REPORTS_DIR, { recursive: true });
  fs.writeFileSync(appiumCfg.PATHS.RESULTS_JSONL, "", "utf8");
}

function appendTestResult(record) {
  fs.mkdirSync(appiumCfg.PATHS.REPORTS_DIR, { recursive: true });
  fs.appendFileSync(appiumCfg.PATHS.RESULTS_JSONL, JSON.stringify(record) + "\n", "utf8");
}

function readAllResults() {
  if (!fs.existsSync(appiumCfg.PATHS.RESULTS_JSONL)) return [];
  return fs
    .readFileSync(appiumCfg.PATHS.RESULTS_JSONL, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line, index) => {
      const parsed = JSON.parse(line);
      return {
        ...parsed,
        testId: `MOB-${String(index + 1).padStart(3, "0")}`
      };
    });
}

function styleHeader(row, colorHex = "1E3A8A") {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${colorHex}` } };
  row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  row.height = 24;
}

function autoFit(ws, minW = 14, maxW = 46) {
  ws.columns.forEach((col) => {
    let w = minW;
    col.eachCell({ includeEmpty: true }, (cell) => {
      const v = cell.value == null ? "" : String(cell.value);
      w = Math.max(w, Math.min(maxW, v.length + 4));
    });
    col.width = w;
  });
}

async function generateExcelAndHtmlReports(explicitResults = null) {
  const results = explicitResults || readAllResults();
  fs.mkdirSync(appiumCfg.PATHS.REPORTS_DIR, { recursive: true });

  const total = results.length;
  const passed = results.filter((r) => r.status === "Passed").length;
  const failed = results.filter((r) => r.status === "Failed").length;
  const skipped = results.filter((r) => r.status === "Skipped").length;
  const passPct = total ? Number(((passed / total) * 100).toFixed(2)) : 0;
  const failPct = total ? Number(((failed / total) * 100).toFixed(2)) : 0;
  const totalDurationMs = results.reduce((sum, r) => sum + (Number(r.durationMs) || 0), 0);

  const wb = new ExcelJS.Workbook();
  wb.creator = "PHARMAVISION Mobile QA";
  wb.created = new Date();

  // 1. Mobile Test Summary
  const s1 = wb.addWorksheet("Mobile Test Summary", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.addRow([
    "Total Tests",
    "Passed",
    "Failed",
    "Skipped",
    "Pass %",
    "Fail %",
    "Total Duration (ms)",
    "Device",
    "Android Version",
    "Executed At"
  ]);
  styleHeader(s1.getRow(1));
  s1.addRow([
    total,
    passed,
    failed,
    skipped,
    `${passPct}%`,
    `${failPct}%`,
    totalDurationMs,
    appiumCfg.DEVICE_NAME,
    appiumCfg.PLATFORM_VERSION,
    new Date().toISOString()
  ]);
  autoFit(s1);

  // 2. Detailed Test Cases
  const s2 = wb.addWorksheet("Detailed Test Cases", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.addRow([
    "Test ID",
    "Module",
    "Test Scenario",
    "Device",
    "Android Version",
    "Expected Result",
    "Actual Result",
    "Status",
    "Execution Duration (ms)",
    "Error Details",
    "Screenshot Path"
  ]);
  styleHeader(s2.getRow(1));
  results.forEach((r) => {
    const row = s2.addRow([
      r.testId,
      r.module,
      r.scenario,
      r.device,
      r.androidVersion,
      r.expected,
      r.actual,
      r.status,
      r.durationMs,
      r.errorDetails,
      r.screenshotPath
    ]);
    const st = row.getCell(8);
    if (r.status === "Passed") {
      st.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
      st.font = { bold: true, color: { argb: "FF065F46" } };
    } else if (r.status === "Failed") {
      st.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
      st.font = { bold: true, color: { argb: "FF991B1B" } };
    }
  });
  s2.autoFilter = { from: "A1", to: `K${Math.max(2, results.length + 1)}` };
  autoFit(s2);

  // 3. Module-wise Analysis
  const s3 = wb.addWorksheet("Module-wise Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s3.addRow(["Module", "Total", "Passed", "Failed", "Pass %", "Total Duration (ms)"]);
  styleHeader(s3.getRow(1));
  const modMap = new Map();
  for (const r of results) {
    if (!modMap.has(r.module)) modMap.set(r.module, { total: 0, passed: 0, failed: 0, dur: 0 });
    const m = modMap.get(r.module);
    m.total += 1;
    if (r.status === "Passed") m.passed += 1;
    if (r.status === "Failed") m.failed += 1;
    m.dur += Number(r.durationMs) || 0;
  }
  for (const [mod, m] of modMap.entries()) {
    s3.addRow([mod, m.total, m.passed, m.failed, `${((m.passed / m.total) * 100).toFixed(2)}%`, m.dur]);
  }
  autoFit(s3);

  // 4. Failure Analysis
  const s4 = wb.addWorksheet("Failure Analysis", { views: [{ state: "frozen", ySplit: 1 }] });
  s4.addRow(["Test ID", "Module", "Scenario", "Error Details", "Screenshot Path"]);
  styleHeader(s4.getRow(1), "991B1B");
  const fails = results.filter((r) => r.status === "Failed");
  if (fails.length === 0) {
    s4.addRow(["None", "N/A", "No failures recorded", "N/A", "N/A"]);
  } else {
    fails.forEach((f) => s4.addRow([f.testId, f.module, f.scenario, f.errorDetails, f.screenshotPath || "N/A"]));
  }
  autoFit(s4);

  // 5. Device Compatibility
  const s5 = wb.addWorksheet("Device Compatibility", { views: [{ state: "frozen", ySplit: 1 }] });
  s5.addRow(["Device", "Android Version", "App Package", "Total Executed", "Pass %"]);
  styleHeader(s5.getRow(1), "4338CA");
  s5.addRow([appiumCfg.DEVICE_NAME, appiumCfg.PLATFORM_VERSION, appiumCfg.APP_PACKAGE, total, `${passPct}%`]);
  autoFit(s5);

  // 6. Execution Performance
  const s6 = wb.addWorksheet("Execution Performance", { views: [{ state: "frozen", ySplit: 1 }] });
  const durs = results.map((r) => Number(r.durationMs) || 0);
  const avg = durs.length ? Number((durs.reduce((a, b) => a + b, 0) / durs.length).toFixed(2)) : 0;
  s6.addRow(["Metric", "Value (ms)"]);
  styleHeader(s6.getRow(1), "0F766E");
  s6.addRow(["Average Test Duration", avg]);
  s6.addRow(["Min Test Duration", durs.length ? Math.min(...durs) : 0]);
  s6.addRow(["Max Test Duration", durs.length ? Math.max(...durs) : 0]);
  autoFit(s6);

  await wb.xlsx.writeFile(appiumCfg.PATHS.EXCEL_REPORT);
  console.log(`[MobileExcelReporter] Saved: ${appiumCfg.PATHS.EXCEL_REPORT}`);

  const summaryPayload = { total, passed, failed, skipped, passPct, totalDurationMs, results };
  fs.writeFileSync(
    path.join(appiumCfg.PATHS.REPORTS_DIR, "mobile-e2e-results.json"),
    JSON.stringify(summaryPayload, null, 2),
    "utf8"
  );

  generateMobileHtmlReport(summaryPayload, appiumCfg.PATHS.HTML_REPORT);
}

module.exports = {
  initResultsStore,
  appendTestResult,
  generateExcelAndHtmlReports
};
