# PHARMAVISION Automated Testing & CI/CD Infrastructure

This directory contains the complete, isolated testing, security auditing, load testing, and reporting infrastructure for **PHARMAVISION** (`web/`, `web/api/`, and `mobile/`).

## Directory Layout

- `WebE2E/` — Node.js + Selenium WebDriver + Mocha end-to-end suite with 5-sheet Excel (`reports/web-e2e-report.xlsx`) and Chart.js HTML (`reports/web-e2e-report.html`) reports.
- `MobileAppium/` — Node.js + Appium (UiAutomator2) + WebdriverIO + Mocha suite for the Flutter Android app (`com.pharmavision.app`) with 6-sheet Excel (`reports/mobile-appium-report.xlsx`) and HTML (`reports/mobile-appium-report.html`) reports.
- `API_LoadTesting/` — k6 baseline load test (`100` VUs for `1m`) + defensive summary parser generating `reports/api-load-test-report.xlsx` and `reports/api-load-test-report.html`.
- `SecurityAudit/` — Static code, CORS, header, secret-exposure, and `npm audit` scanner generating `reports/security-report.xlsx`, `reports/security-review.html`, and `reports/security-executive-summary.md`.
- `Final_Reports/` — Master aggregator generating `PHARMAVISION_MASTER_TEST_REPORT.xlsx` from executed suite outputs only.

## Local Execution

### 1. Web Selenium E2E
```bash
cd PHARMAVISION_TESTING/WebE2E
npm install
# Start web/ preview in another terminal: cd ../../web && npm run build && npx vite preview --port 5173
TEST_BASE_URL=http://127.0.0.1:5173 npm run test:excel
```

### 2. Mobile Appium E2E
```bash
cd PHARMAVISION_TESTING/MobileAppium
npm install
# Build debug APK in mobile/: flutter build apk --debug
# Start emulator + Appium, or run via CI script:
bash scripts/ci_run_tests.sh
```

### 3. API Baseline Load Testing (k6)
```bash
cd PHARMAVISION_TESTING/API_LoadTesting
npm install
k6 run --summary-export=reports/summary.json scripts/load-test.js
npm run parse
```

### 4. Security Audit
```bash
cd PHARMAVISION_TESTING/SecurityAudit
npm install
npm run audit:run
```

### 5. Master Excel Report
```bash
cd PHARMAVISION_TESTING/Final_Reports
npm install
npm run build:master
```

## GitHub Actions Workflows (`.github/workflows/`)
- `web-e2e.yml` — Builds `web/`, launches Vite preview, runs Selenium E2E, uploads `web-e2e-reports`.
- `mobile-appium-e2e.yml` — Builds Flutter debug APK (using CI-safe stubs for gitignored Firebase/env files if absent), boots Android API 29 emulator, runs Appium E2E, uploads `mobile-appium-reports`.
- `api-load-testing.yml` — Runs 100 VU / 1m k6 test against local preview or authorized `target_url`, uploads `api-load-test-reports`.
- `security-review.yml` — Audits source & `web/` dependencies, fails on `Critical > 0`, uploads `security-audit-reports`.
- `test-summary.yml` — Builds and uploads `PHARMAVISION_MASTER_TEST_REPORT.xlsx`.
