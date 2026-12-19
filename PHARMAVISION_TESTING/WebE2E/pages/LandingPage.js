const { By } = require("selenium-webdriver");
const { BasePage } = require("./BasePage");

class LandingPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.locators = {
      heroHeading: By.css("h1"),
      navLinks: By.css("header a, nav a"),
      aboutLink: By.css('a[href="/about"]'),
      loginLink: By.css('a[href="/login"]'),
      images: By.css("img"),
      footer: By.css("footer")
    };
  }

  async openHome() {
    await this.open("/");
    await this.waitForVisible(this.locators.heroHeading);
  }

  async openAbout() {
    await this.open("/about");
    await this.waitForVisible(this.locators.heroHeading);
  }

  async getHeroText() {
    const el = await this.waitForVisible(this.locators.heroHeading);
    return el.getText();
  }

  async getNavLinksCount() {
    const links = await this.driver.findElements(this.locators.navLinks);
    return links.length;
  }

  async getImagesWithAltStatus() {
    const imgs = await this.driver.findElements(this.locators.images);
    const results = [];
    for (const img of imgs) {
      const alt = await img.getAttribute("alt");
      const src = await img.getAttribute("src");
      results.push({ src, alt });
    }
    return results;
  }
}

module.exports = LandingPage;
