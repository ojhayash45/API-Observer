const Log = require("../models/Log");
const { fetchTrace } = require("../services/traceService");

exports.getTrace = async (req, res, next) => {
  const { traceId } = req.params;
  if (!/^[0-9a-f]{32}$/i.test(traceId)) {
    return res.status(400).json({ error: "Trace ID must be a 32-character hexadecimal ID" });
  }

  try {
    const owned = await Log.exists({ ownerId: req.user.id, traceId: traceId.toLowerCase() });
    if (!owned) return res.status(404).json({ error: "Trace not found" });
    const trace = await fetchTrace(traceId.toLowerCase());
    if (!trace) {
      return res.status(404).json({
        error: "This trace is still being collected or is unavailable",
        traceStatus: "pending",
        traceId,
      });
    }
    return res.json(trace);
  } catch (error) {
    return next(error);
  }
};
