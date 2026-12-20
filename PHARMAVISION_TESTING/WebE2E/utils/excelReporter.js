const fs = require("fs");
const path = require("path");
const Mocha = require("mocha");
const ExcelJS = require("exceljs");
const config = require("../selenium.config");
const { generateHtmlReport } = require("./htmlReportGenerator");

const {
  EVENT_RUN_BEGIN,
  EVENT_RUN_END,
  EVENT_TEST_PASS,
  EVENT_TEST_FAIL,
  EVENT_TEST_PENDING,
  EVENT_HOOK_FAIL
} = Mocha.Runner.constants;

function styleHeaderRow(row, fillHex = "1E3A8A") {
  row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
  row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: `FF${fillHex}` } };
  row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  row.height = 24;
}

function autoFitColumns(worksheet, minWidth = 14, maxWidth = 48) {
  worksheet.columns.forEach((col) => {
    let longest = minWidth;
    col.eachCell({ includeEmpty: true }, (cell) => {
      const val = cell.value == null ? "" : String(cell.value);
      longest = Math.max(longest, Math.min(maxWidth, val.length + 4));
    });
    col.width = longest;
  });
}

class PharmaVisionExcelReporter extends Mocha.reporters.Base {
  constructor(runner, options) {
    super(runner, options);
    this.results = [];
    this.startTime = Date.now();
    this.counter = 0;

    runner.on(EVENT_RUN_BEGIN, () => {
      this.startTime = Date.now();
    });

    runner.on(EVENT_TEST_PASS, (test) => {
      this.recordTest(test, "Passed", null);
    });

    runner.on(EVENT_TEST_FAIL, (test, err) => {
      this.recordTest(test, "Failed", err);
    });

    runner.on(EVENT_TEST_PENDING, (test) => {
      this.recordTest(test, "Skipped", null);
    });

    runner.on(EVENT_HOOK_FAIL, (hook, err) => {
      console.error(`[ExcelReporter] Hook failure in "${hook.title}":`, err && err.message ? err.message : err);
      this.recordTest(
        {
          title: hook.title || "Suite Hook Failure",
          parent: hook.parent,
          duration: typeof hook.duration === "number" ? hook.duration : 0,
          meta: {
            testId: `HOOK-${String(this.counter + 1).padStart(3, "0")}`,
            module: "Setup / Teardown Hook",
            category: "Test Lifecycle",
            expected: "Hook completes without exception"
          }
        },
        "Failed",
        err
      );
    });

    runner.once(EVENT_RUN_END, async () => {
      const totalDurationMs = Date.now() - this.startTime;
      try {
        await this.writeReports(totalDurationMs);
      } catch (err) {
        console.error("[ExcelReporter] Failed to generate reports:", err);
      }
    });
  }

  recordTest(test, status, err) {
    this.counter += 1;
    const meta = test.meta || {};
    const suiteTitle = test.parent ? test.parent.title : "General";
    const rawDuration = typeof test.duration === "number" ? test.duration : 0;

    const record = {
      testId: meta.testId || `WEB-${String(this.counter).padStart(3, "0")}`,
      module: meta.module || suiteTitle || "General",
      category: meta.category || suiteTitle || "Functional",
      scenario: test.title,
      expected: meta.expected || "Expected behavior verified",
      actual:
        status === "Passed"
          ? meta.actual || "Verified successfully"
          : status === "Skipped"
          ? "Test skipped"
          : err
          ? err.message
          : "Assertion failed",
      status,
      durationMs: rawDuration,
      errorMessage: err ? `${err.message}\n${err.stack || ""}`.trim() : "",
      screenshotPath: meta.screenshotPath || ""
    };

    this.results.push(record);
    const icon = status === "Passed" ? "PASS" : status === "Failed" ? "FAIL" : "SKIP";
    console.log(`[${icon}] ${record.testId} | ${record.module} | ${record.scenario} (${record.durationMs}ms)`);
  }

  async writeReports(totalDurationMs) {
    fs.mkdirSync(config.PATHS.REPORTS_DIR, { recursive: true });

    const total = this.results.length;
    const passed = this.results.filter((r) => r.status === "Passed").length;
    const failed = this.results.filter((r) => r.status === "Failed").length;
    const skipped = this.results.filter((r) => r.status === "Skipped").length;
    const passPct = total > 0 ? Number(((passed / total) * 100).toFixed(2)) : 0;
    const failPct = total > 0 ? Number(((failed / total) * 100).toFixed(2)) : 0;

    const summaryPayload = {
      total,
      passed,
      failed,
      skipped,
      passPct,
      failPct,
      totalDurationMs,
      browser: config.BROWSER,
      buildVersion: config.BUILD_VERSION,
      executedAt: new Date().toISOString(),
      results: this.results
    };

    fs.writeFileSync(config.PATHS.RESULTS_JSON, JSON.stringify(summaryPayload, null, 2), "utf8");

    const wb = new ExcelJS.Workbook();
    wb.creator = "PHARMAVISION QA Automation";
    wb.created = new Date();

    // SHEET 1: TEST EXECUTION SUMMARY
    const s1 = wb.addWorksheet("TEST EXECUTION SUMMARY", {
      views: [{ state: "frozen", ySplit: 1 }]
    });
    s1.addRow([
      "Total Tests",
      "Passed",
      "Failed",
      "Skipped",
      "Pass Percentage",
      "Fail Percentage",
      "Total Execution Time (ms)",
      "Browser",
      "Build Version",
      "Execution Date"
    ]);
    styleHeaderRow(s1.getRow(1));
    s1.addRow([
      total,
      passed,
      failed,
      skipped,
      `${passPct}%`,
      `${failPct}%`,
      totalDurationMs,
      config.BROWSER,
      config.BUILD_VERSION,
      summaryPayload.executedAt
    ]);
    autoFitColumns(s1);

    // SHEET 2: DETAILED TEST CASES
    const s2 = wb.addWorksheet("DETAILED TEST CASES", {
      views: [{ state: "frozen", ySplit: 1 }]
    });
    s2.addRow([
      "Test ID",
      "Module",
      "Test Category",
      "Test Scenario",
      "Expected Result",
      "Actual Result",
      "Status",
      "Execution Duration (ms)",
      "Error Message",
      "Screenshot Path"
    ]);
    styleHeaderRow(s2.getRow(1));

    this.results.forEach((r) => {
      const row = s2.addRow([
        r.testId,
        r.module,
        r.category,
        r.scenario,
        r.expected,
        r.actual,
        r.status,
        r.durationMs,
        r.errorMessage,
        r.screenshotPath
      ]);
      const statusCell = row.getCell(7);
      if (r.status === "Passed") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFD1FAE5" } };
        statusCell.font = { bold: true, color: { argb: "FF065F46" } };
      } else if (r.status === "Failed") {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEE2E2" } };
        statusCell.font = { bold: true, color: { argb: "FF991B1B" } };
      } else {
        statusCell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFEF3C7" } };
        statusCell.font = { bold: true, color: { argb: "FF92400E" } };
      }
    });
    s2.autoFilter = { from: "A1", to: `J${Math.max(2, this.results.length + 1)}` };
    autoFitColumns(s2);

    // SHEET 3: MODULE-WISE ANALYSIS
    const s3 = wb.addWorksheet("MODULE-WISE ANALYSIS", {
      views: [{ state: "frozen", ySplit: 1 }]
    });
    s3.addRow([
      "Module Name",
      "Total Tests",
      "Passed",
      "Failed",
      "Pass Percentage",
      "Fail Percentage"
    ]);
    styleHeaderRow(s3.getRow(1));

    const moduleMap = new Map();
    for (const r of this.results) {
      if (!moduleMap.has(r.module)) {
        moduleMap.set(r.module, { total: 0, passed: 0, failed: 0, totalDuration: 0 });
      }
      const entry = moduleMap.get(r.module);
      entry.total += 1;
      if (r.status === "Passed") entry.passed += 1;
      if (r.status === "Failed") entry.failed += 1;
      entry.totalDuration += r.durationMs;
    }

    for (const [modName, stats] of moduleMap.entries()) {
      const mPass = stats.total > 0 ? ((stats.passed / stats.total) * 100).toFixed(2) : "0.00";
      const mFail = stats.total > 0 ? ((stats.failed / stats.total) * 100).toFixed(2) : "0.00";
      s3.addRow([modName, stats.total, stats.passed, stats.failed, `${mPass}%`, `${mFail}%`]);
    }
    s3.autoFilter = { from: "A1", to: `F${Math.max(2, moduleMap.size + 1)}` };
    autoFitColumns(s3);

    // SHEET 4: FAILURE ANALYSIS
    const s4 = wb.addWorksheet("FAILURE ANALYSIS", {
      views: [{ state: "frozen", ySplit: 1 }]
    });
    s4.addRow([
      "Failed Test ID",
      "Failed Module",
      "Error Details",
      "Failure Reason",
      "Screenshot",
      "Suggested Investigation"
    ]);
    styleHeaderRow(s4.getRow(1), "991B1B");

    const failures = this.results.filter((r) => r.status === "Failed");
    if (failures.length === 0) {
      s4.addRow(["None", "N/A", "No failures recorded in this run", "N/A", "N/A", "All executed checks passed"]);
    } else {
      failures.forEach((f) => {
        s4.addRow([
          f.testId,
          f.module,
          f.errorMessage,
          f.actual,
          f.screenshotPath || "Not captured",
          `Inspect ${f.module} UI/route selectors, network logs, and screenshot`
        ]);
      });
    }
    autoFitColumns(s4);

    // SHEET 5: PERFORMANCE ANALYSIS
    const s5 = wb.addWorksheet("PERFORMANCE ANALYSIS", {
      views: [{ state: "frozen", ySplit: 1 }]
    });
    const durations = this.results.map((r) => r.durationMs);
    const avgMs = durations.length ? Number((durations.reduce((a, b) => a + b, 0) / durations.length).toFixed(2)) : 0;
    const minMs = durations.length ? Math.min(...durations) : 0;
    const maxMs = durations.length ? Math.max(...durations) : 0;

    s5.addRow(["Metric / Scope", "Value (ms)", "Details"]);
    styleHeaderRow(s5.getRow(1), "0F766E");
    s5.addRow(["Average Execution Time", avgMs, `Across ${total} test cases`]);
    s5.addRow(["Minimum Execution Time", minMs, "Fastest single test case"]);
    s5.addRow(["Maximum Execution Time", maxMs, "Slowest single test case"]);

    s5.addRow([]);
    const slowestHeader = s5.addRow(["Slowest Test Cases", "Duration (ms)", "Module"]);
    styleHeaderRow(slowestHeader, "334155");
    [...this.results]
      .sort((a, b) => b.durationMs - a.durationMs)
      .slice(0, 10)
      .forEach((r) => {
        s5.addRow([`${r.testId}: ${r.scenario}`, r.durationMs, r.module]);
      });

    s5.addRow([]);
    const modPerfHeader = s5.addRow(["Module-wise Execution Time", "Total Duration (ms)", "Test Count"]);
    styleHeaderRow(modPerfHeader, "334155");
    for (const [modName, stats] of moduleMap.entries()) {
      s5.addRow([modName, stats.totalDuration, stats.total]);
    }
    autoFitColumns(s5);

    await wb.xlsx.writeFile(config.PATHS.EXCEL_REPORT);
    console.log(`[ExcelReporter] Saved Excel report: ${config.PATHS.EXCEL_REPORT}`);

    generateHtmlReport(summaryPayload, config.PATHS.HTML_REPORT);
    console.log(`[ExcelReporter] Saved HTML report: ${config.PATHS.HTML_REPORT}`);
  }
}

module.exports = PharmaVisionExcelReporter;
