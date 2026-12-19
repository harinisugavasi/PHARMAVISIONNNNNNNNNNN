const fs = require("fs");
const path = require("path");
const config = require("../selenium.config");

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function generateHtmlReport(summary, outputPath = config.PATHS.HTML_REPORT) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });

  const moduleAgg = {};
  for (const r of summary.results || []) {
    if (!moduleAgg[r.module]) moduleAgg[r.module] = { passed: 0, failed: 0, skipped: 0 };
    if (r.status === "Passed") moduleAgg[r.module].passed += 1;
    else if (r.status === "Failed") moduleAgg[r.module].failed += 1;
    else moduleAgg[r.module].skipped += 1;
  }

  const rowsHtml = (summary.results || [])
    .map(
      (r) => `
      <tr class="status-${r.status.toLowerCase()}">
        <td>${escapeHtml(r.testId)}</td>
        <td>${escapeHtml(r.module)}</td>
        <td>${escapeHtml(r.category)}</td>
        <td>${escapeHtml(r.scenario)}</td>
        <td><span class="badge ${r.status.toLowerCase()}">${escapeHtml(r.status)}</span></td>
        <td>${Number(r.durationMs)} ms</td>
        <td>${escapeHtml(r.errorMessage || "-")}</td>
      </tr>`
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>PHARMAVISION Web E2E Report</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px; }
    .container { max-width: 1280px; margin: 0 auto; }
    h1 { margin: 0 0 8px; font-size: 1.75rem; color: #f8fafc; }
    .meta { color: #94a3b8; font-size: 0.9rem; margin-bottom: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 10px; padding: 16px; }
    .card .label { color: #94a3b8; font-size: 0.8rem; text-transform: uppercase; }
    .card .val { font-size: 1.6rem; font-weight: 700; margin-top: 6px; }
    .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(360px, 1fr)); gap: 20px; margin-bottom: 24px; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; border-radius: 10px; overflow: hidden; font-size: 0.88rem; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #334155; text-align: left; vertical-align: top; }
    th { background: #0f172a; color: #cbd5e1; position: sticky; top: 0; }
    .badge { padding: 2px 8px; border-radius: 999px; font-weight: 600; font-size: 0.78rem; }
    .badge.passed { background: #064e3b; color: #6ee7b7; }
    .badge.failed { background: #7f1d1d; color: #fca5a5; }
    .badge.skipped { background: #78350f; color: #fcd34d; }
  </style>
</head>
<body>
  <div class="container">
    <h1>PHARMAVISION — Web Selenium E2E Execution Report</h1>
    <div class="meta">Browser: ${escapeHtml(summary.browser)} | Build: ${escapeHtml(summary.buildVersion)} | Executed: ${escapeHtml(summary.executedAt)}</div>
    <div class="grid">
      <div class="card"><div class="label">Total Tests</div><div class="val">${summary.total}</div></div>
      <div class="card"><div class="label">Passed</div><div class="val" style="color:#34d399">${summary.passed}</div></div>
      <div class="card"><div class="label">Failed</div><div class="val" style="color:#f87171">${summary.failed}</div></div>
      <div class="card"><div class="label">Pass Rate</div><div class="val">${summary.passPct}%</div></div>
      <div class="card"><div class="label">Duration</div><div class="val">${summary.totalDurationMs} ms</div></div>
    </div>
    <div class="charts">
      <div class="card"><canvas id="statusChart"></canvas></div>
      <div class="card"><canvas id="moduleChart"></canvas></div>
    </div>
    <table>
      <thead>
        <tr><th>ID</th><th>Module</th><th>Category</th><th>Scenario</th><th>Status</th><th>Duration</th><th>Error</th></tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>
  <script>
    new Chart(document.getElementById("statusChart"), {
      type: "doughnut",
      data: {
        labels: ["Passed", "Failed", "Skipped"],
        datasets: [{ data: [${summary.passed}, ${summary.failed}, ${summary.skipped}], backgroundColor: ["#10b981", "#ef4444", "#f59e0b"] }]
      }
    });
    const modData = ${JSON.stringify(moduleAgg)};
    new Chart(document.getElementById("moduleChart"), {
      type: "bar",
      data: {
        labels: Object.keys(modData),
        datasets: [
          { label: "Passed", data: Object.values(modData).map(m => m.passed), backgroundColor: "#10b981" },
          { label: "Failed", data: Object.values(modData).map(m => m.failed), backgroundColor: "#ef4444" }
        ]
      },
      options: { scales: { x: { stacked: true }, y: { stacked: true } } }
    });
  </script>
</body>
</html>`;

  fs.writeFileSync(outputPath, html, "utf8");
}

if (require.main === module) {
  const jsonPath = config.PATHS.RESULTS_JSON;
  if (fs.existsSync(jsonPath)) {
    const data = JSON.parse(fs.readFileSync(jsonPath, "utf8"));
    generateHtmlReport(data, config.PATHS.HTML_REPORT);
  }
}

module.exports = { generateHtmlReport };
