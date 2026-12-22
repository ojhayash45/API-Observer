const Log = require("../models/Log");
const mongoose = require("mongoose");

exports.getLogs = async (req, res, next) => {
  try {
    const { search, method, status, limit = 100 } = req.query;
    const filter = { ownerId: req.user.id };

    if (search) filter.url = { $regex: search, $options: "i" };
    if (method) filter.method = String(method).toUpperCase();
    if (status) {
      const statusNumber = Number(status);
      if (!Number.isNaN(statusNumber)) filter.statusCode = statusNumber;
    }

    const logs = await Log.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 100, 500));

    res.json(logs);
  } catch (error) {
    next(error);
  }
};

exports.getLogById = async (req, res, next) => {
  try {
    const log = await Log.findOne({ _id: req.params.id, ownerId: req.user.id });
    if (!log) return res.status(404).json({ error: "Request log not found" });
    res.json(log);
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/logs/:id
 * Permanently delete a single API request history record from the database.
 */
exports.deleteLog = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Validate that id is a valid MongoDB ObjectId
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid record ID" });
    }

    const deleted = await Log.findOneAndDelete({ _id: id, ownerId: req.user.id });

    if (!deleted) {
      return res.status(404).json({ error: "Request history record not found" });
    }

    return res.status(200).json({
      success: true,
      message: "API request history deleted successfully",
      deletedId: id,
    });
  } catch (error) {
    next(error);
  }
};

exports.getStats = async (req, res, next) => {
  try {
    const [totals] = await Log.aggregate([
      { $match: { ownerId: req.user.id } },
      { $group: {
        _id: null,
        total: { $sum: 1 },
        successful: { $sum: { $cond: ["$success", 1, 0] } },
        failed: { $sum: { $cond: ["$success", 0, 1] } },
        averageResponseTime: { $avg: "$responseTime" },
      } },
    ]);

    const statusDistribution = await Log.aggregate([
      { $match: { ownerId: req.user.id } },
      { $group: { _id: "$statusCode", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]);

    const recent = await Log.find({ ownerId: req.user.id }).sort({ createdAt: -1 }).limit(50).lean();
    const latencyTrend = recent.slice().reverse().map((log) => ({
      time: new Date(log.createdAt).toLocaleTimeString(),
      responseTime: log.responseTime,
    }));

    res.json({
      totalRequests: totals?.total || 0,
      successfulRequests: totals?.successful || 0,
      failedRequests: totals?.failed || 0,
      averageResponseTime: Math.round(totals?.averageResponseTime || 0),
      errorRate: totals?.total ? ((totals.failed / totals.total) * 100).toFixed(2) : "0.00",
      statusDistribution: statusDistribution.map((item) => ({ status: item._id || "Network error", count: item.count })),
      latencyTrend,
      recentRequests: recent,
    });
  } catch (error) {
    next(error);
  }
};