const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const { authCookieName, authSecret } = require("../config/auth");

module.exports = async function requireAuth(req, res, next) {
  const token = req.cookies?.[authCookieName];
  if (!token) return res.status(401).json({ error: "Please log in to continue." });

  let payload;
  try {
    payload = jwt.verify(token, authSecret, { algorithms: ["HS256"] });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: "Your session has expired. Please log in again." });
    }
    throw error;
  }

  if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
    return res.status(401).json({ error: "Your session is invalid. Please log in again." });
  }

  const user = await User.findById(payload.sub).select("name email");
  if (!user) return res.status(401).json({ error: "Your account is no longer available." });

  req.sessionExpiresAt = payload.exp * 1000;
  req.user = {
    id: user.id,
    name: user.name,
    email: user.email,
  };
  return next();
};
