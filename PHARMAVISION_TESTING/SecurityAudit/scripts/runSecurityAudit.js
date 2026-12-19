const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");
const ExcelJS = require("exceljs");

const REPO_ROOT = path.resolve(__dirname, "..", "..");
const WEB_DIR = path.join(REPO_ROOT, "web");
const MOBILE_DIR = path.join(REPO_ROOT, "mobile");
const REPORTS_DIR = path.resolve(__dirname, "..", "reports");

const EXCEL_OUT = path.join(REPORTS_DIR, "security-report.xlsx");
const HTML_OUT = path.join(REPORTS_DIR, "security-review.html");
const MD_OUT = path.join(REPORTS_DIR, "security-executive-summary.md");
const JSON_OUT = path.join(REPORTS_DIR, "security-findings.json");

function readSafe(filePath) {
  return fs.existsSync(filePath) ? fs.readFileSync(filePath, "utf8") : "";
}

function walkFiles(dir, exts, results = []) {
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", "dist", "build", ".dart_tool", ".gradle", ".agents"].includes(entry.name)) {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walkFiles(full, exts, results);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

function collectStaticFindings() {
  const findings = [];
  let counter = 1;
  const add = (severity, category, file, line, title, evidence, recommendation) => {
    findings.push({
      id: `SEC-${String(counter++).padStart(3, "0")}`,
      severity,
      category,
      file: path.relative(REPO_ROOT, file).replace(/\\/g, "/"),
      line: line || "-",
      title,
      evidence,
      recommendation
    });
  };

  // 1. Secret exposure scan across web & mobile source
  const sourceFiles = [
    ...walkFiles(path.join(WEB_DIR, "src"), [".js", ".jsx", ".ts", ".tsx"]),
    ...walkFiles(path.join(WEB_DIR, "api"), [".js", ".mjs"]),
    ...walkFiles(path.join(MOBILE_DIR, "lib"), [".dart"])
  ];
  const secretRegex = /(AIza[0-9A-Za-z_-]{35}|sk-[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{36}|BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY)/;
  for (const f of sourceFiles) {
    const content = readSafe(f);
    const lines = content.split(/\r?\n/);
    lines.forEach((ln, idx) => {
      if (secretRegex.test(ln)) {
        add(
          "Critical",
          "Secret Exposure",
          f,
          idx + 1,
          "Hardcoded secret or API key pattern detected",
          ln.trim().slice(0, 120),
          "Move secret to environment variables / secret manager and rotate exposed key."
        );
      }
    });
  }

  // 2. Inspect web/api/tts.js for wildcard CORS
  const ttsFile = path.join(WEB_DIR, "api", "tts.js");
  const ttsCode = readSafe(ttsFile);
  if (ttsCode.includes('Access-Control-Allow-Origin", "*"')) {
    add(
      "Low",
      "CORS Configuration",
      ttsFile,
      null,
      "Wildcard Access-Control-Allow-Origin on /api/tts",
      'res.setHeader("Access-Control-Allow-Origin", "*")',
      "Restrict CORS origin to trusted PHARMAVISION domains when Credentials are enabled."
    );
  }

  // 3. Inspect web/api/extract.js for authentication, input validation & rate limiting
  const extractFile = path.join(WEB_DIR, "api", "extract.js");
  const extractCode = readSafe(extractFile);
  if (extractCode) {
    if (!extractCode.includes("jwtVerify")) {
      add(
        "High",
        "Authentication",
        extractFile,
        null,
        "Missing JWT verification in /api/extract",
        "jwtVerify not detected",
        "Enforce Firebase ID token verification before processing uploads."
      );
    }
    if (!/rate[-_]?limit/i.test(extractCode)) {
      add(
        "Medium",
        "API Validation & Abuse Protection",
        extractFile,
        null,
        "No explicit per-IP or per-user rate limiting in /api/extract",
        "No rate-limiter middleware detected in serverless handler",
        "Add Upstash/Redis or edge rate limiting to protect Gemini API quota."
      );
    }
  }

  // 4. Inspect web/index.html for CSP & security meta/headers
  const indexHtml = path.join(WEB_DIR, "index.html");
  const indexCode = readSafe(indexHtml);
  if (indexCode && !indexCode.includes("Content-Security-Policy")) {
    add(
      "Low",
      "Security Headers",
      indexHtml,
      null,
      "Content-Security-Policy not defined in index.html or vercel.json",
      "No CSP meta tag or header rule found",
      "Configure a Content-Security-Policy header in vercel.json or index.html."
    );
  }

  // 5. Inspect web/vercel.json for security headers
  const webVercel = path.join(WEB_DIR, "vercel.json");
  const webVercelCode = readSafe(webVercel);
  if (webVercelCode && !webVercelCode.includes("X-Frame-Options") && !webVercelCode.includes("X-Content-Type-Options")) {
    add(
      "Low",
      "Security Headers",
      webVercel,
      null,
      "Missing clickjacking/MIME-sniffing headers in web/vercel.json",
      "X-Frame-Options / X-Content-Type-Options not configured",
      "Add X-Content-Type-Options: nosniff and X-Frame-Options: DENY headers in vercel.json."
    );
  }

  // 6. Inspect Firebase rules presence in repo
  const hasFirestoreRules =
    fs.existsSync(path.join(REPO_ROOT, "firestore.rules")) ||
    fs.existsSync(path.join(WEB_DIR, "firestore.rules"));
  if (!hasFirestoreRules) {
    add(
      "Informational",
      "Firebase Security Rules",
      path.join(WEB_DIR, "src", "lib", "firebase.js"),
      null,
      "firestore.rules not version-controlled in repository",
      "No firestore.rules file found in repository root or web/",
      "Export and version-control Firestore security rules so access policies are peer-reviewed."
    );
  }

  // 7. Inspect client-side storage usage
  const cacheFile = path.join(WEB_DIR, "src", "services", "profileCacheService.js");
  const cacheCode = readSafe(cacheFile);
  if (cacheCode && cacheCode.includes("localStorage")) {
    add(
      "Informational",
      "Sensitive Information Handling",
      cacheFile,
      null,
      "Browser localStorage used for client-side caching",
      "localStorage reference found in profileCacheService.js",
      "Ensure only non-sensitive display metadata is cached and cleared on sign-out."
    );
  }

  return findings;
}

function collectNpmAuditFindings(findings) {
  try {
    const out = execSync("npm audit --json", { cwd: WEB_DIR, stdio: ["ignore", "pipe", "pipe"] }).toString("utf8");
    const parsed = JSON.parse(out);
    const vulns = parsed.vulnerabilities || {};
    for (const [pkg, info] of Object.entries(vulns)) {
      const sevMap = {
        critical: "Critical",
        high: "High",
        moderate: "Medium",
        low: "Low",
        info: "Informational"
      };
      findings.push({
        id: `DEP-${pkg.toUpperCase().replace(/[^A-Z0-9]/g, "_").slice(0, 18)}`,
        severity: sevMap[String(info.severity || "low").toLowerCase()] || "Low",
        category: "Dependency Vulnerability",
        file: "web/package.json",
        line: "-",
        title: `Vulnerable dependency: ${pkg}`,
        evidence: `Severity=${info.severity}, range=${info.range || "unknown"}`,
        recommendation: info.fixAvailable ? "Run npm audit fix or upgrade package" : "Monitor upstream advisory"
      });
    }
  } catch (err) {
    // npm audit exits non-zero when vulnerabilities exist; parse stdout if available
    if (err && err.stdout) {
      try {
        const parsed = JSON.parse(err.stdout.toString("utf8"));
        const vulns = parsed.vulnerabilities || {};
        for (const [pkg, info] of Object.entries(vulns)) {
          findings.push({
            id: `DEP-${pkg.toUpperCase().replace(/[^A-Z0-9]/g, "_").slice(0, 18)}`,
            severity: String(info.severity || "Low").replace(/^./, (c) => c.toUpperCase()),
            category: "Dependency Vulnerability",
            file: "web/package.json",
            line: "-",
            title: `Vulnerable dependency: ${pkg}`,
            evidence: `Severity=${info.severity}, range=${info.range || "unknown"}`,
            recommendation: "Review npm audit output and upgrade vulnerable package"
          });
        }
      } catch {
        // Ignore if npm not installed or unparseable
      }
    }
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
      w = Math.max(w, Math.min(54, s.length + 4));
    });
    col.width = w;
  });
}

async function main() {
  fs.mkdirSync(REPORTS_DIR, { recursive: true });
  const findings = collectStaticFindings();
  collectNpmAuditFindings(findings);

  const counts = {
    Critical: findings.filter((f) => f.severity === "Critical").length,
    High: findings.filter((f) => f.severity === "High").length,
    Medium: findings.filter((f) => f.severity === "Medium").length,
    Low: findings.filter((f) => f.severity === "Low").length,
    Informational: findings.filter((f) => f.severity === "Informational").length
  };

  const payload = {
    executedAt: new Date().toISOString(),
    totalFindings: findings.length,
    counts,
    findings
  };
  fs.writeFileSync(JSON_OUT, JSON.stringify(payload, null, 2), "utf8");

  // Excel report
  const wb = new ExcelJS.Workbook();
  wb.creator = "PHARMAVISION DevSecOps";
  const s1 = wb.addWorksheet("Security Summary", { views: [{ state: "frozen", ySplit: 1 }] });
  s1.addRow(["Severity", "Count"]);
  styleHeader(s1.getRow(1));
  Object.entries(counts).forEach(([sev, cnt]) => s1.addRow([sev, cnt]));
  s1.addRow(["Total Findings", findings.length]);
  autoFit(s1);

  const s2 = wb.addWorksheet("Security Findings", { views: [{ state: "frozen", ySplit: 1 }] });
  s2.addRow(["ID", "Severity", "Category", "File", "Line", "Title", "Evidence", "Recommendation"]);
  styleHeader(s2.getRow(1));
  findings.forEach((f) => {
    s2.addRow([f.id, f.severity, f.category, f.file, f.line, f.title, f.evidence, f.recommendation]);
  });
  s2.autoFilter = { from: "A1", to: `H${Math.max(2, findings.length + 1)}` };
  autoFit(s2);

  await wb.xlsx.writeFile(EXCEL_OUT);

  // Markdown executive summary
  const md = `# PHARMAVISION Security Audit Executive Summary

- **Executed At**: ${payload.executedAt}
- **Total Findings**: ${findings.length}
- **Critical**: ${counts.Critical}
- **High**: ${counts.High}
- **Medium**: ${counts.Medium}
- **Low**: ${counts.Low}
- **Informational**: ${counts.Informational}

| ID | Severity | Category | File | Finding |
| --- | --- | --- | --- | --- |
${findings.map((f) => `| ${f.id} | ${f.severity} | ${f.category} | \`${f.file}\` | ${f.title} |`).join("\n")}
`;
  fs.writeFileSync(MD_OUT, md, "utf8");

  // HTML report
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>PHARMAVISION Security Review</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js"></script>
  <style>
    body { font-family: system-ui, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 24px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-bottom: 20px; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 8px; padding: 14px; }
    table { width: 100%; border-collapse: collapse; background: #1e293b; margin-top: 20px; }
    th, td { padding: 10px; border-bottom: 1px solid #334155; text-align: left; }
    th { background: #020617; }
  </style>
</head>
<body>
  <h1>PHARMAVISION — Security Review Report</h1>
  <div class="grid">
    <div class="card"><div>Critical</div><h2>${counts.Critical}</h2></div>
    <div class="card"><div>High</div><h2>${counts.High}</h2></div>
    <div class="card"><div>Medium</div><h2>${counts.Medium}</h2></div>
    <div class="card"><div>Low</div><h2>${counts.Low}</h2></div>
    <div class="card"><div>Informational</div><h2>${counts.Informational}</h2></div>
  </div>
  <div class="card" style="max-width:420px"><canvas id="secChart"></canvas></div>
  <table>
    <thead><tr><th>ID</th><th>Severity</th><th>Category</th><th>File</th><th>Title</th><th>Recommendation</th></tr></thead>
    <tbody>
      ${findings.map((f) => `<tr><td>${f.id}</td><td>${f.severity}</td><td>${f.category}</td><td>${f.file}</td><td>${f.title}</td><td>${f.recommendation}</td></tr>`).join("\n")}
    </tbody>
  </table>
  <script>
    new Chart(document.getElementById("secChart"), {
      type: "doughnut",
      data: {
        labels: ["Critical", "High", "Medium", "Low", "Informational"],
        datasets: [{ data: [${counts.Critical}, ${counts.High}, ${counts.Medium}, ${counts.Low}, ${counts.Informational}], backgroundColor: ["#dc2626", "#ea580c", "#f59e0b", "#3b82f6", "#64748b"] }]
      }
    });
  </script>
</body>
</html>`;
  fs.writeFileSync(HTML_OUT, html, "utf8");

  if (process.env.GITHUB_STEP_SUMMARY) {
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md, "utf8");
  }

  console.log(`[SecurityAudit] Findings: Critical=${counts.Critical}, High=${counts.High}, Medium=${counts.Medium}, Low=${counts.Low}, Info=${counts.Informational}`);

  if (process.env.FAIL_ON_CRITICAL !== "false" && counts.Critical > 0) {
    console.error(`[SecurityAudit] Failing due to ${counts.Critical} Critical finding(s).`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
