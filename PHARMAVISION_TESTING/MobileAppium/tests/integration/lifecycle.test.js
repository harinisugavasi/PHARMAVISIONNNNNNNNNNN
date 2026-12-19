const { expect } = require("chai");
const appiumCfg = require("../../config/appium.config");
const AppBasePage = require("../../pages/AppBasePage");

describe("Application Lifecycle & Integration", function () {
  const page = new AppBasePage();

  it("MOB-INT-001: App survives backgrounding and resumes into com.pharmavision.app", async function () {
    await page.waitForAppActive(appiumCfg.APP_PACKAGE);
    await page.backgroundAndResume(2);
    const pkg = await browser.getCurrentPackage();
    expect(pkg).to.equal(appiumCfg.APP_PACKAGE);
  });

  it("MOB-INT-002: Device window size is valid for responsive Flutter rendering", async function () {
    const rect = await browser.getWindowRect();
    expect(rect.width).to.be.greaterThan(200);
    expect(rect.height).to.be.greaterThan(300);
  });
});
