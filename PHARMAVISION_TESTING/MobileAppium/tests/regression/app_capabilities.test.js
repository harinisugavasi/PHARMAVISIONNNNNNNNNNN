const { expect } = require("chai");
const appiumCfg = require("../../config/appium.config");
const AppBasePage = require("../../pages/AppBasePage");

describe("Mobile Regression & System Capabilities", function () {
  const page = new AppBasePage();

  it("MOB-REG-001: Native Android context is active for Flutter host view", async function () {
    await page.waitForAppActive(appiumCfg.APP_PACKAGE);
    const contexts = await browser.getContexts();
    expect(contexts).to.include("NATIVE_APP");
  });

  it("MOB-REG-002: Screen rotation to PORTRAIT remains stable without crash", async function () {
    await browser.setOrientation("PORTRAIT");
    const pkg = await browser.getCurrentPackage();
    expect(pkg).to.equal(appiumCfg.APP_PACKAGE);
  });
});
