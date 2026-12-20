const { fetchTrace } = require("../services/traceService");

exports.getTrace = async (req, res, next) => {
  const { traceId } = req.params;
  if (!/^[0-9a-f]{32}$/i.test(traceId)) {
    return res.status(400).json({ error: "Trace ID must be a 32-character hexadecimal ID" });
  }

  try {
    const trace = await fetchTrace(traceId);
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
