const fs = require("fs");
const path = require("path");

function esc(v) {
  return String(v || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function generateMobileHtmlReport(summary, outputPath) {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const rows = (summary.results || [])
    .map(
      (r) => `<tr>
        <td>${esc(r.testId)}</td>
        <td>${esc(r.module)}</td>
        <td>${esc(r.scenario)}</td>
        <td>${esc(r.status)}</td>
        <td>${Number(r.durationMs)} ms</td>
        <td>${esc(r.errorDetails || "-")}</td>
      </tr>`
    )
    .join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>PHARMAVISION Mobile Appium Report</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; margin-top: 20px; }
    th, td { padding: 10px; border-bottom: 1px solid #334155; text-align: left; }
    th { background: #020617; }
  </style>
</head>
<body>
  <h1>PHARMAVISION — Mobile Appium E2E Report</h1>
  <div class="grid">
    <div class="card"><div>Total</div><h2>${summary.total}</h2></div>
    <div class="card"><div>Passed</div><h2 style="color:#34d399">${summary.passed}</h2></div>
    <div class="card"><div>Failed</div><h2 style="color:#f87171">${summary.failed}</h2></div>
    <div class="card"><div>Pass Rate</div><h2>${summary.passPct}%</h2></div>
  </div>
  <div class="card" style="max-width:420px"><canvas id="mobChart"></canvas></div>
  <table>
    <thead><tr><th>ID</th><th>Module</th><th>Scenario</th><th>Status</th><th>Duration</th><th>Error</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <script>
    new Chart(document.getElementById("mobChart"), {
      type: "doughnut",
      data: {
        labels: ["Passed", "Failed", "Skipped"],
        datasets: [{ data: [${summary.passed}, ${summary.failed}, ${summary.skipped}], backgroundColor: ["#10b981", "#ef4444", "#f59e0b"] }]
      }
    });
  </script>
</body>
</html>`;
  fs.writeFileSync(outputPath, html, "utf8");
}

module.exports = { generateMobileHtmlReport };
