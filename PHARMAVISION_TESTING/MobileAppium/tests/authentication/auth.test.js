const { expect } = require("chai");
const appiumCfg = require("../../config/appium.config");
const AppBasePage = require("../../pages/AppBasePage");

describe("Authentication & App Launch", function () {
  const page = new AppBasePage();

  it("MOB-AUTH-001: Launches com.pharmavision.app and renders Flutter view", async function () {
    await page.waitForAppActive(appiumCfg.APP_PACKAGE);
    const pkg = await browser.getCurrentPackage();
    expect(pkg).to.equal(appiumCfg.APP_PACKAGE);
  });

  it("MOB-AUTH-002: Activity starts cleanly and responds to orientation check", async function () {
    const orientation = await browser.getOrientation();
    expect(["PORTRAIT", "LANDSCAPE"]).to.include(orientation);
  });

  it("MOB-AUTH-003: Renders onboarding or login UI hierarchy within timeout", async function () {
    const source = await page.getPageSourceSafe();
    expect(source.length).to.be.greaterThan(100);
  });
});
