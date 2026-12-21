const crypto = require("node:crypto");

const authSecret = process.env.AUTH_JWT_SECRET || crypto.randomBytes(64).toString("hex");

if (!process.env.AUTH_JWT_SECRET) {
  console.warn("AUTH_JWT_SECRET is unset; using a temporary key. Existing sessions will expire when the backend restarts.");
}

module.exports = {
  authSecret,
  authCookieName: "api_observer_session",
  authSessionMs: 12 * 60 * 60 * 1000,
  authCookieOptions: {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.COOKIE_SECURE === "true" || process.env.NODE_ENV === "production",
    path: "/",
  },
};
