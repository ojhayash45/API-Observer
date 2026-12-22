const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const {
  authCookieName,
  authCookieOptions,
  authSecret,
  authSessionMs,
} = require("../config/auth");

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const passwordRounds = 12;

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email };
}

function setSessionCookie(res, user) {
  const token = jwt.sign({ sub: user.id }, authSecret, {
    algorithm: "HS256",
    expiresIn: Math.floor(authSessionMs / 1000),
  });
  res.cookie(authCookieName, token, { ...authCookieOptions, maxAge: authSessionMs });
}

exports.register = async (req, res) => {
  if (process.env.OWNER_IP && req.ip !== process.env.OWNER_IP) {
    return res.status(403).json({ error: "Registration is restricted to the deployment owner's network." });
  }
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!name || name.length > 80) {
    return res.status(400).json({ error: "Enter a name between 1 and 80 characters." });
  }
  if (email.length > 254 || !emailPattern.test(email)) {
    return res.status(400).json({ error: "Enter a valid email address." });
  }
  if (password.length < 8 || Buffer.byteLength(password, "utf8") > 72) {
    return res.status(400).json({ error: "Your password must be at least 8 characters and no more than 72 bytes." });
  }

  const passwordHash = await bcrypt.hash(password, passwordRounds);
  try {
    const user = await User.create({ name, email, passwordHash });
    setSessionCookie(res, user);
    return res.status(201).json({ user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "An account with this email already exists." });
    }
    throw error;
  }
};

exports.login = async (req, res) => {
  const body = req.body && typeof req.body === "object" ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!email || !password) {
    return res.status(400).json({ error: "Enter your email and password." });
  }

  const user = await User.findOne({ email }).select("+passwordHash");
  const passwordMatches = user && await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    return res.status(401).json({ error: "Email or password is incorrect." });
  }

  setSessionCookie(res, user);
  return res.json({ user: publicUser(user) });
};

exports.currentUser = (req, res) => {
  res.json({ user: req.user });
};

exports.logout = (req, res) => {
  const token = req.cookies?.[authCookieName];
  if (token) {
    for (const socket of req.app.get("io")?.sockets.sockets.values() || []) {
      if (socket.request.cookies?.[authCookieName] === token) socket.disconnect(true);
    }
  }
  res.clearCookie(authCookieName, authCookieOptions);
  res.status(204).end();
};
