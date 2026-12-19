class AppBasePage {
  async waitForAppActive(expectedPkg = "com.pharmavision.app", timeoutMs = 20000) {
    await browser.waitUntil(
      async () => (await browser.getCurrentPackage()) === expectedPkg,
      { timeout: timeoutMs, timeoutMsg: `Expected package ${expectedPkg} to be active` }
    );
  }

  async getPageSourceSafe() {
    return browser.getPageSource();
  }

  async findByTextContains(text) {
    return $(`android=new UiSelector().textContains("${text}")`);
  }

  async findByDescriptionContains(desc) {
    return $(`android=new UiSelector().descriptionContains("${desc}")`);
  }

  async backgroundAndResume(seconds = 2) {
    await browser.background(seconds);
  }
}

module.exports = AppBasePage;
