const path = require("path");

const BASE_URL = (process.env.BASE_URL || process.env.TEST_BASE_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
const HEADLESS = process.env.HEADLESS !== "false";
const BROWSER = process.env.BROWSER || "chrome";
const BUILD_VERSION = process.env.GITHUB_RUN_NUMBER
  ? `build-${process.env.GITHUB_RUN_NUMBER}`
  : process.env.BUILD_VERSION || "local-dev";

module.exports = {
  BASE_URL,
  HEADLESS,
  BROWSER,
  BUILD_VERSION,
  TIMEOUTS: {
    PAGE_LOAD: 15000,
    ELEMENT: 10000,
    SCRIPT: 10000
  },
  PATHS: {
    REPORTS_DIR: path.resolve(__dirname, "reports"),
    SCREENSHOTS_DIR: path.resolve(__dirname, "screenshots"),
    LOGS_DIR: path.resolve(__dirname, "logs"),
    EXCEL_REPORT: path.resolve(__dirname, "reports", "web-e2e-report.xlsx"),
    HTML_REPORT: path.resolve(__dirname, "reports", "web-e2e-report.html"),
    RESULTS_JSON: path.resolve(__dirname, "reports", "web-e2e-results.json"),
    FIXTURES_DIR: path.resolve(__dirname, "fixtures")
  },
  TEST_CREDENTIALS: {
    email: process.env.E2E_TEST_EMAIL || "e2e.tester@pharmavision.example.com",
    password: process.env.E2E_TEST_PASSWORD || "TestPass!2026"
  }
};
