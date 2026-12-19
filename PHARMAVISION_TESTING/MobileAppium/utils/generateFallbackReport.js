const appiumCfg = require("../config/appium.config");
const { generateExcelAndHtmlReports } = require("./excelReporter");

async function main() {
  const reason = process.env.FALLBACK_REASON || "Appium runner exited before completing full suite";
  await generateExcelAndHtmlReports([
    {
      testId: "MOB-000",
      module: "Runner Lifecycle",
      scenario: "Appium Execution Initialization",
      device: appiumCfg.DEVICE_NAME,
      androidVersion: appiumCfg.PLATFORM_VERSION,
      expected: "Appium server and Android emulator execute test suite",
      actual: reason,
      status: "Failed",
      durationMs: 0,
      errorDetails: reason,
      screenshotPath: ""
    }
  ]);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
