const fs = require("fs");
const path = require("path");
const { Builder, By, until } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");
const config = require("../selenium.config");

async function createDriver() {
  const options = new chrome.Options();
  if (process.env.CHROME_BIN) {
    options.setChromeBinaryPath(process.env.CHROME_BIN);
  }
  if (config.HEADLESS) {
    options.addArguments("--headless=new");
  }
  options.addArguments(
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--disable-software-rasterizer",
    "--window-size=1440,900"
  );

  try {
    const driver = await new Builder()
      .forBrowser(config.BROWSER)
      .setChromeOptions(options)
      .build();

    await driver.manage().setTimeouts({
      pageLoad: config.TIMEOUTS.PAGE_LOAD,
      script: config.TIMEOUTS.SCRIPT
    });

    return driver;
  } catch (err) {
    const diag = [
      `[WebE2E] Browser initialization failed`,
      `Browser: ${config.BROWSER} | Headless: ${config.HEADLESS} | BASE_URL: ${config.BASE_URL}`,
      `CHROME_BIN: ${process.env.CHROME_BIN || "default"}`,
      `Error: ${err.message}`,
      err.stack || ""
    ].join("\n");
    console.error(diag);
    try {
      fs.mkdirSync(config.PATHS.LOGS_DIR, { recursive: true });
      fs.writeFileSync(path.join(config.PATHS.LOGS_DIR, "browser-init-error.log"), diag, "utf8");
    } catch {
      // Ignore log write failure
    }
    throw err;
  }
}

async function captureFailureScreenshot(driver, testId) {
  if (!driver) return "";
  try {
    fs.mkdirSync(config.PATHS.SCREENSHOTS_DIR, { recursive: true });
    const safeName = String(testId).replace(/[^a-zA-Z0-9_-]/g, "_");
    const filePath = path.join(config.PATHS.SCREENSHOTS_DIR, `${safeName}_${Date.now()}.png`);
    const base64 = await driver.takeScreenshot();
    fs.writeFileSync(filePath, base64, "base64");
    return path.relative(path.resolve(__dirname, ".."), filePath).replace(/\\/g, "/");
  } catch (err) {
    return "";
  }
}

class BasePage {
  constructor(driver) {
    this.driver = driver;
  }

  async open(routePath = "/") {
    const cleanPath = routePath.startsWith("/") ? routePath : `/${routePath}`;
    await this.driver.get(`${config.BASE_URL}${cleanPath}`);
    await this.waitForBody();
  }

  async waitForBody() {
    await this.driver.wait(until.elementLocated(By.css("body")), config.TIMEOUTS.ELEMENT);
  }

  async getCurrentPath() {
    const currentUrl = await this.driver.getCurrentUrl();
    return new URL(currentUrl).pathname;
  }

  async waitForVisible(locator, timeout = config.TIMEOUTS.ELEMENT) {
    const el = await this.driver.wait(until.elementLocated(locator), timeout);
    await this.driver.wait(until.elementIsVisible(el), timeout);
    return el;
  }

  async getBodyText() {
    const body = await this.driver.findElement(By.css("body"));
    return body.getText();
  }

  async setViewport(width, height) {
    await this.driver.manage().window().setRect({ width, height, x: 0, y: 0 });
  }
}

module.exports = {
  BasePage,
  createDriver,
  captureFailureScreenshot
};
