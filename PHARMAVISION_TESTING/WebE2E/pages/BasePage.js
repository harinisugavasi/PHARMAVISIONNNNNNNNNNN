const fs = require("fs");
const path = require("path");
const { Builder, By, until } = require("selenium-webdriver");
const chrome = require("selenium-webdriver/chrome");
const config = require("../selenium.config");

async function createDriver() {
  const options = new chrome.Options();
  if (config.HEADLESS) {
    options.addArguments("--headless=new");
  }
  options.addArguments(
    "--no-sandbox",
    "--disable-dev-shm-usage",
    "--disable-gpu",
    "--window-size=1440,900"
  );

  const driver = await new Builder()
    .forBrowser(config.BROWSER)
    .setChromeOptions(options)
    .build();

  await driver.manage().setTimeouts({
    pageLoad: config.TIMEOUTS.PAGE_LOAD,
    script: config.TIMEOUTS.SCRIPT
  });

  return driver;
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
