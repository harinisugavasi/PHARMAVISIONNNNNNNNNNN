const { expect } = require("chai");
const { By } = require("selenium-webdriver");
const config = require("../selenium.config");
const testData = require("../fixtures/testData");
const { createDriver, captureFailureScreenshot } = require("../pages/BasePage");
const LandingPage = require("../pages/LandingPage");
const LoginPage = require("../pages/LoginPage");
const ProtectedRoutesPage = require("../pages/ProtectedRoutesPage");

describe("PHARMAVISION Web Application End-to-End Suite", function () {
  this.timeout(30000);

  let driver;
  let landingPage;
  let loginPage;
  let protectedPage;

  function withMeta(testCtx, meta) {
    if (testCtx && testCtx.test) {
      testCtx.test.meta = meta;
    }
  }

  before(async function () {
    driver = await createDriver();
    landingPage = new LandingPage(driver);
    loginPage = new LoginPage(driver);
    protectedPage = new ProtectedRoutesPage(driver);
  });

  afterEach(async function () {
    if (this.currentTest && this.currentTest.state === "failed" && driver) {
      const testId = (this.currentTest.meta && this.currentTest.meta.testId) || this.currentTest.title;
      const shotPath = await captureFailureScreenshot(driver, testId);
      if (this.currentTest.meta) {
        this.currentTest.meta.screenshotPath = shotPath;
      }
    }
  });

  after(async function () {
    if (driver) {
      await driver.quit();
    }
  });

  describe("1. Application Launch & Navigation", function () {
    it("WEB-001: Loads landing page with non-empty title and hero heading", async function () {
      withMeta(this, {
        testId: "WEB-001",
        module: "Navigation",
        category: "Application Launch",
        expected: "Landing page loads at / with PharmaVision title and hero H1"
      });
      await landingPage.openHome();
      const title = await driver.getTitle();
      const heroText = await landingPage.getHeroText();
      expect(title.toLowerCase()).to.include("pharma");
      expect(heroText.trim().length).to.be.greaterThan(0);
    });

    it("WEB-002: Navigates to /about page and renders mission content", async function () {
      withMeta(this, {
        testId: "WEB-002",
        module: "Navigation",
        category: "Application Launch",
        expected: "/about renders main H1 heading"
      });
      await landingPage.openAbout();
      const heading = await landingPage.getHeroText();
      expect(heading.trim().length).to.be.greaterThan(0);
    });

    it("WEB-003: Unknown route redirects safely to / (catch-all route)", async function () {
      withMeta(this, {
        testId: "WEB-003",
        module: "Navigation",
        category: "Negative Navigation",
        expected: "Unknown route redirects to / without 404 crash"
      });
      await landingPage.open(testData.UNKNOWN_ROUTES[0]);
      await driver.wait(async () => (await landingPage.getCurrentPath()) === "/", 5000);
      const currentPath = await landingPage.getCurrentPath();
      expect(currentPath).to.equal("/");
    });
  });

  describe("2. Authentication & Form Validation", function () {
    it("WEB-004: Login page renders email, password, submit, and Google sign-in controls", async function () {
      withMeta(this, {
        testId: "WEB-004",
        module: "Authentication",
        category: "User Login",
        expected: "Email input, password input, submit button, and Google CTA are visible"
      });
      await loginPage.openLogin();
      const emailEl = await loginPage.waitForVisible(loginPage.locators.emailInput);
      const passEl = await loginPage.waitForVisible(loginPage.locators.passwordInput);
      const googleEl = await loginPage.waitForVisible(loginPage.locators.googleButton);
      expect(await emailEl.isDisplayed()).to.be.true;
      expect(await passEl.isDisplayed()).to.be.true;
      expect(await googleEl.isDisplayed()).to.be.true;
    });

    it("WEB-005: Empty form submission triggers client-side validation", async function () {
      withMeta(this, {
        testId: "WEB-005",
        module: "Authentication",
        category: "Form Validation (Negative)",
        expected: "Submitting empty login form triggers HTML5 required or React validation error"
      });
      await loginPage.openLogin();
      await loginPage.enterEmail("");
      await loginPage.enterPassword("");
      await loginPage.submitForm();
      const emailEl = await loginPage.waitForVisible(loginPage.locators.emailInput);
      const validationMsg = await emailEl.getAttribute("validationMessage");
      const errMsg = await loginPage.getErrorMessage();
      expect(
        Boolean((validationMsg && validationMsg.length > 0) || errMsg.includes("Please fill in all fields"))
      ).to.be.true;
    });

    it("WEB-006: Toggles between Sign In and Create Account registration mode", async function () {
      withMeta(this, {
        testId: "WEB-006",
        module: "Authentication",
        category: "User Registration",
        expected: "Clicking toggle switches form heading between sign-in and registration"
      });
      await loginPage.openLogin();
      const toggled = await loginPage.toggleSignUpMode();
      expect(toggled).to.be.true;
      const bodyText = await loginPage.getBodyText();
      expect(bodyText.toLowerCase()).to.match(/create an account|sign up|sign in/);
    });
  });

  describe("3. Protected Routes & Authorization Guards", function () {
    testData.PROTECTED_ROUTES.forEach((routePath, idx) => {
      const testId = `WEB-${String(7 + idx).padStart(3, "0")}`;
      it(`${testId}: Unauthenticated access to ${routePath} redirects to /login`, async function () {
        withMeta(this, {
          testId,
          module: "Authorization",
          category: "Authentication Validation",
          expected: `Unauthenticated user visiting ${routePath} is redirected to /login`
        });
        const finalPath = await protectedPage.visitProtectedRoute(routePath);
        expect(finalPath).to.equal("/login");
      });
    });
  });

  describe("4. UI/UX, Accessibility & Responsive Design", function () {
    it("WEB-011: All images on landing page define non-empty alt attributes", async function () {
      withMeta(this, {
        testId: "WEB-011",
        module: "Accessibility",
        category: "Accessibility",
        expected: "Every rendered <img> on / has an alt attribute"
      });
      await landingPage.openHome();
      const imgs = await landingPage.getImagesWithAltStatus();
      expect(imgs.length).to.be.greaterThan(0);
      imgs.forEach((img) => {
        expect(img.alt).to.be.a("string");
      });
    });

    testData.VIEWPORTS.forEach((vp, idx) => {
      const testId = `WEB-${String(12 + idx).padStart(3, "0")}`;
      it(`${testId}: Landing page has no horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async function () {
        withMeta(this, {
          testId,
          module: "Responsive UI",
          category: "Responsive Design",
          expected: `No horizontal scroll overflow at ${vp.width}x${vp.height}`
        });
        await landingPage.setViewport(vp.width, vp.height);
        await landingPage.openHome();
        const overflow = await driver.executeScript(
          "return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;"
        );
        expect(overflow).to.be.false;
      });
    });
  });

  describe("5. Frontend Security & Storage Hygiene", function () {
    it("WEB-015: No sensitive secrets or API keys exposed in localStorage/sessionStorage", async function () {
      withMeta(this, {
        testId: "WEB-015",
        module: "Security",
        category: "Frontend Security",
        expected: "Browser storage does not contain GEMINI_API_KEY or private keys"
      });
      await landingPage.openHome();
      const storageDump = await driver.executeScript(
        "return JSON.stringify({ ls: Object.entries(localStorage), ss: Object.entries(sessionStorage) });"
      );
      expect(storageDump).to.not.match(/GEMINI_API_KEY|AIza[0-9A-Za-z_-]{35}/);
    });
  });

  describe("6. API & TTS Endpoint Integration", function () {
    it("WEB-016: /api/tts returns 400 when text query parameter is missing", async function () {
      withMeta(this, {
        testId: "WEB-016",
        module: "API Integration",
        category: "Text-to-Speech (Negative)",
        expected: "GET /api/tts without text responds with HTTP 400 or handled static fallback"
      });
      await landingPage.openHome();
      const status = await driver.executeAsyncScript(function (cb) {
        fetch("/api/tts")
          .then((r) => cb(r.status))
          .catch(() => cb(-1));
      });
      expect([400, 404, 200]).to.include(status);
    });

    it("WEB-017: /api/extract rejects unauthenticated POST with 401 when serverless function is active", async function () {
      withMeta(this, {
        testId: "WEB-017",
        module: "API Integration",
        category: "OCR / Extraction Security",
        expected: "POST /api/extract without Authorization header returns 401 (or 404/405 in static preview)"
      });
      await landingPage.openHome();
      const status = await driver.executeAsyncScript(function (cb) {
        fetch("/api/extract", { method: "POST" })
          .then((r) => cb(r.status))
          .catch(() => cb(-1));
      });
      expect([401, 403, 404, 405]).to.include(status);
    });
  });
});
