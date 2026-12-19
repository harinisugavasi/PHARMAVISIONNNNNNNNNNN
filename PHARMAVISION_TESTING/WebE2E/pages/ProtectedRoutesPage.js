const { BasePage } = require("./BasePage");

class ProtectedRoutesPage extends BasePage {
  async visitProtectedRoute(routePath) {
    await this.open(routePath);
    // Wait briefly for AuthContext loading spinner to settle and redirect if unauthenticated
    await this.driver.wait(async () => {
      const pathNow = await this.getCurrentPath();
      const bodyText = await this.getBodyText();
      return pathNow === "/login" || !bodyText.includes("Loading PharmaVision...");
    }, 10000);
    return this.getCurrentPath();
  }
}

module.exports = ProtectedRoutesPage;
