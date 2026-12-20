module.exports = function historyDeleteAuth(req, res, next) {
  if (process.env.HISTORY_REQUIRE_AUTH !== "true") return next();

  const authorization = req.get("authorization") || "";
  const bearerToken = authorization.startsWith("Bearer ") ? authorization.slice(7).trim() : "";
  const apiKey = req.get("x-api-key") || bearerToken;

  if (!apiKey) {
    return res.status(401).json({ error: "Authentication required for history deletion" });
  }

  if (!process.env.HISTORY_DELETE_API_KEY || apiKey !== process.env.HISTORY_DELETE_API_KEY) {
    return res.status(403).json({ error: "Not authorized to delete API request history" });
  }

  return next();
};
