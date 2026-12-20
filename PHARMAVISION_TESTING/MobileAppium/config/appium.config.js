const path = require("path");

const DEFAULT_APK = path.resolve(
  __dirname,
  "..",
  "..",
  "..",
  "mobile",
  "build",
  "app",
  "outputs",
  "flutter-apk",
  "app-debug.apk"
);

module.exports = {
  APK_PATH: process.env.APK_PATH || DEFAULT_APK,
  APP_PACKAGE: process.env.APP_PACKAGE || "com.pharmavision.app",
  APP_ACTIVITY: process.env.APP_ACTIVITY || ".MainActivity",
  DEVICE_NAME: process.env.ANDROID_DEVICE_NAME || "Android Emulator",
  PLATFORM_VERSION: process.env.ANDROID_PLATFORM_VERSION || "10.0",
  APPIUM_HOST: process.env.APPIUM_HOST || "127.0.0.1",
  APPIUM_PORT: Number(process.env.APPIUM_PORT || 4723),
  PATHS: {
    REPORTS_DIR: path.resolve(__dirname, "..", "reports"),
    SCREENSHOTS_DIR: path.resolve(__dirname, "..", "screenshots"),
    LOGS_DIR: path.resolve(__dirname, "..", "logs"),
    RESULTS_JSONL: path.resolve(__dirname, "..", "reports", ".wdio-results.jsonl"),
    EXCEL_REPORT: path.resolve(__dirname, "..", "reports", "mobile-appium-report.xlsx"),
    HTML_REPORT: path.resolve(__dirname, "..", "reports", "mobile-appium-report.html")
  }
};
