const { BasePage } = require("./BasePage");

class ProtectedRoutesPage extends BasePage {
  async visitProtectedRoute(routePath) {
    await this.open(routePath);
    await this.driver.wait(async () => {
      const pathNow = await this.getCurrentPath();
      return pathNow === "/login";
    }, 12000);
    return this.getCurrentPath();
  }
}

module.exports = ProtectedRoutesPage;
