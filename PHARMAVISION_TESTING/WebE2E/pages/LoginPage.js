const { By } = require("selenium-webdriver");
const { BasePage } = require("./BasePage");

class LoginPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.locators = {
      heading: By.css("h2"),
      logoImg: By.css('img[alt="PharmaVision Logo"]'),
      emailInput: By.css('input[type="email"]'),
      passwordInput: By.css('input[type="password"]'),
      submitButton: By.css('button[type="submit"]'),
      googleButton: By.xpath("//button[contains(., 'Google')]"),
      toggleModeButton: By.xpath("//button[contains(., 'Sign up') or contains(., 'Sign in') or contains(., 'Create') or contains(., 'Already')]"),
      errorBanner: By.css("div.bg-red-50")
    };
  }

  async openLogin() {
    await this.open("/login");
    await this.waitForVisible(this.locators.emailInput);
  }

  async enterEmail(email) {
    const input = await this.waitForVisible(this.locators.emailInput);
    await input.clear();
    if (email) await input.sendKeys(email);
  }

  async enterPassword(password) {
    const input = await this.waitForVisible(this.locators.passwordInput);
    await input.clear();
    if (password) await input.sendKeys(password);
  }

  async submitForm() {
    const btn = await this.waitForVisible(this.locators.submitButton);
    await btn.click();
  }

  async getErrorMessage() {
    try {
      const el = await this.waitForVisible(this.locators.errorBanner, 5000);
      return el.getText();
    } catch {
      return "";
    }
  }

  async toggleSignUpMode() {
    const btns = await this.driver.findElements(By.css("button[type='button']"));
    for (const b of btns) {
      const txt = (await b.getText()).toLowerCase();
      if (txt.includes("sign up") || txt.includes("create") || txt.includes("already")) {
        await b.click();
        return true;
      }
    }
    return false;
  }
}

module.exports = LoginPage;
