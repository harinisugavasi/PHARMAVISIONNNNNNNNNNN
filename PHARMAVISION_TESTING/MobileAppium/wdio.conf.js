const fs = require("fs");
const path = require("path");
const appiumCfg = require("./config/appium.config");
const {
  initResultsStore,
  appendTestResult,
  generateExcelAndHtmlReports
} = require("./utils/excelReporter");

exports.config = {
  runner: "local",
  hostname: appiumCfg.APPIUM_HOST,
  port: appiumCfg.APPIUM_PORT,
  path: "/",
  specs: [process.env.WDIO_CI_SPEC || "./tests/**/*.test.js"],
  maxInstances: 1,
  capabilities: [
    {
      platformName: "Android",
      "appium:automationName": "UiAutomator2",
      "appium:deviceName": appiumCfg.DEVICE_NAME,
      "appium:platformVersion": appiumCfg.PLATFORM_VERSION,
      "appium:app": appiumCfg.APK_PATH,
      "appium:appPackage": appiumCfg.APP_PACKAGE,
      "appium:appActivity": appiumCfg.APP_ACTIVITY,
      "appium:autoGrantPermissions": true,
      "appium:noReset": false,
      "appium:newCommandTimeout": 180
    }
  ],
  logLevel: "warn",
  bail: 0,
  waitforTimeout: 15000,
  connectionRetryTimeout: 120000,
  connectionRetryCount: 2,
  framework: "mocha",
  reporters: ["spec"],
  autoCompileOpts: {
    autoCompile: false
  },
  mochaOpts: {
    ui: "bdd",
    timeout: 60000
  },

  onPrepare() {
    initResultsStore();
  },

  async afterTest(test, context, { error, duration, passed }) {
    let screenshotPath = "";
    if (!passed && typeof browser !== "undefined") {
      try {
        fs.mkdirSync(appiumCfg.PATHS.SCREENSHOTS_DIR, { recursive: true });
        const safeName = test.title.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 60);
        const absShot = path.join(appiumCfg.PATHS.SCREENSHOTS_DIR, `${safeName}_${Date.now()}.png`);
        await browser.saveScreenshot(absShot);
        screenshotPath = path.relative(__dirname, absShot).replace(/\\/g, "/");
      } catch {
        screenshotPath = "";
      }
    }

    appendTestResult({
      testId: `MOB-${Date.now().toString().slice(-5)}`,
      module: test.parent || "Mobile",
      scenario: test.title,
      device: appiumCfg.DEVICE_NAME,
      androidVersion: appiumCfg.PLATFORM_VERSION,
      expected: "Expected mobile UI/lifecycle behavior",
      actual: passed ? "Passed" : error ? error.message : "Failed",
      status: passed ? "Passed" : "Failed",
      durationMs: typeof duration === "number" ? duration : 0,
      errorDetails: error ? `${error.message}\n${error.stack || ""}`.trim() : "",
      screenshotPath
    });
  },

  after(result) {
    if (result !== 0 && !fs.existsSync(appiumCfg.PATHS.RESULTS_JSONL)) {
      appendTestResult({
        testId: "MOB-SETUP-ERR",
        module: "Appium Session Setup",
        scenario: "WebdriverIO Session Initialization",
        device: appiumCfg.DEVICE_NAME,
        androidVersion: appiumCfg.PLATFORM_VERSION,
        expected: "Appium session initializes cleanly",
        actual: `WDIO exited with non-zero result (${result}) before test execution`,
        status: "Failed",
        durationMs: 0,
        errorDetails: "Session or hook failure before afterTest",
        screenshotPath: ""
      });
    }
  },

  async onComplete(exitCode) {
    const hasResults =
      fs.existsSync(appiumCfg.PATHS.RESULTS_JSONL) &&
      fs.readFileSync(appiumCfg.PATHS.RESULTS_JSONL, "utf8").trim().length > 0;
    if (exitCode !== 0 && !hasResults) {
      appendTestResult({
        testId: "MOB-RUNNER-ERR",
        module: "Appium / WDIO Runner",
        scenario: "WDIO Worker Initialization",
        device: appiumCfg.DEVICE_NAME,
        androidVersion: appiumCfg.PLATFORM_VERSION,
        expected: "WDIO workers load specs and execute Appium tests",
        actual: `WDIO exited with code ${exitCode} before any test executed`,
        status: "Failed",
        durationMs: 0,
        errorDetails: "WDIO worker failed before Mocha test execution",
        screenshotPath: ""
      });
    }
    await generateExcelAndHtmlReports();
  }
};
