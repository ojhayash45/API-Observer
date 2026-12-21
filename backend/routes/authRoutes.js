const express = require("express");
const rateLimit = require("express-rate-limit");
const controller = require("../controllers/authController");
const requireAuth = require("../middlewares/requireAuth");
const { authCookieName } = require("../config/auth");

const router = express.Router();
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many sign-in attempts. Please wait a few minutes and try again." },
});

router.post("/register", authLimiter, controller.register);
router.post("/login", authLimiter, controller.login);
router.post("/logout", controller.logout);
router.get("/me", async (req, res, next) => {
  if (!req.cookies?.[authCookieName]) {
    req.user = null;
    return next();
  }
  return requireAuth(req, res, next);
}, controller.currentUser);

module.exports = router;
