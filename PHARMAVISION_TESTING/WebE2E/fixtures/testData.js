module.exports = {
  PUBLIC_ROUTES: ["/", "/about", "/login"],
  PROTECTED_ROUTES: ["/dashboard", "/medicines", "/reminders", "/counterfeit-detector"],
  UNKNOWN_ROUTES: ["/non-existent-route", "/admin/invalid"],
  VIEWPORTS: [
    { name: "Desktop", width: 1440, height: 900 },
    { name: "Tablet", width: 768, height: 1024 },
    { name: "Mobile", width: 375, height: 812 }
  ],
  INVALID_CREDENTIALS: [
    { email: "", password: "", expectedError: "Please fill in all fields" },
    { email: "user@example.com", password: "", expectedError: "Please fill in all fields" },
    { email: "", password: "Password123!", expectedError: "Please fill in all fields" }
  ],
  LANGUAGES: ["en", "te", "ta"]
};
