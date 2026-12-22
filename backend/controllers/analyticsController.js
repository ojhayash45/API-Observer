const Log = require("../models/Log");

const RANGE_MS = {
  "5m": 5 * 60 * 1000,
  "15m": 15 * 60 * 1000,
  "1h": 60 * 60 * 1000,
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
};

const methodNames = new Set(["GET", "POST", "PUT", "PATCH", "DELETE"]);
const statusClassNames = new Set(["2xx", "3xx", "4xx", "5xx", "network"]);

function getDateRange(query) {
  const now = new Date();
  if (query.range === "custom") {
    const from = new Date(query.from);
    const to = new Date(query.to);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from > to) {
      const error = new Error("Custom date range must include valid from and to dates");
      error.status = 400;
      throw error;
    }
    return { $gte: from, $lte: to };
  }
  const duration = RANGE_MS[query.range] || RANGE_MS["24h"];
  return { $gte: new Date(now.getTime() - duration), $lte: now };
}

function getThreshold(query) {
  const configuredValue = Number(process.env.SLOW_REQUEST_THRESHOLD_MS || 1000);
  const configured = Number.isFinite(configuredValue) && configuredValue > 0 ? configuredValue : 1000;
  const threshold = query.slowThresholdMs === undefined ? configured : Number(query.slowThresholdMs);
  return Number.isFinite(threshold) && threshold > 0 ? threshold : configured;
}

function buildMatch(query, createdAt, threshold) {
  const filters = [{ createdAt }];
  if (query.endpoint) filters.push({ url: String(query.endpoint) });
  if (methodNames.has(String(query.method || "").toUpperCase())) {
    filters.push({ method: String(query.method).toUpperCase() });
  }
  if (query.search) {
    const escaped = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filters.push({ url: { $regex: escaped, $options: "i" } });
  }
  if (query.failedOnly === "true") filters.push({ success: false });
  if (query.slowOnly === "true") filters.push({ responseTime: { $gte: threshold } });
  if (query.minLatency !== undefined && Number.isFinite(Number(query.minLatency))) {
    filters.push({ responseTime: { $gte: Number(query.minLatency) } });
  }
  if (query.maxLatency !== undefined && Number.isFinite(Number(query.maxLatency))) {
    filters.push({ responseTime: { ...(filters.find((filter) => filter.responseTime)?.responseTime || {}), $lte: Number(query.maxLatency) } });
  }
  const statusCode = Number(query.statusCode);
  if (query.statusCode && Number.isInteger(statusCode) && statusCode >= 100 && statusCode <= 599) {
    filters.push({ statusCode });
  }
  if (statusClassNames.has(query.statusClass)) {
    const classFilter = query.statusClass === "network"
      ? { $or: [{ statusCode: { $exists: false } }, { statusCode: null }, { networkError: true }] }
      : { statusCode: { $gte: Number(query.statusClass[0]) * 100, $lt: (Number(query.statusClass[0]) + 1) * 100 } };
    filters.push(classFilter);
  }
  return filters.length === 1 ? filters[0] : { $and: filters };
}

function statusCategoryExpression() {
  return {
    $switch: {
      branches: [
        { case: { $eq: [{ $ifNull: ["$statusCode", null] }, null] }, then: "network" },
        { case: { $and: [{ $gte: ["$statusCode", 200] }, { $lt: ["$statusCode", 300] }] }, then: "2xx" },
        { case: { $and: [{ $gte: ["$statusCode", 300] }, { $lt: ["$statusCode", 400] }] }, then: "3xx" },
        { case: { $and: [{ $gte: ["$statusCode", 400] }, { $lt: ["$statusCode", 500] }] }, then: "4xx" },
        { case: { $and: [{ $gte: ["$statusCode", 500] }, { $lt: ["$statusCode", 600] }] }, then: "5xx" },
      ],
      default: "network",
    },
  };
}

function percentilePipeline() {
  const percentiles = [50, 90, 95, 99];
  const output = {
    rank: { $documentNumber: {} },
    total: { $count: {}, window: { documents: ["unbounded", "unbounded"] } },
    successful: { $sum: { $cond: ["$success", 1, 0] }, window: { documents: ["unbounded", "unbounded"] } },
    failed: { $sum: { $cond: ["$success", 0, 1] }, window: { documents: ["unbounded", "unbounded"] } },
    minLatency: { $min: "$responseTime", window: { documents: ["unbounded", "unbounded"] } },
    maxLatency: { $max: "$responseTime", window: { documents: ["unbounded", "unbounded"] } },
  };
  const positionFields = {};
  const selectedRanks = [];
  const groupedPercentiles = {};

  percentiles.forEach((percentile) => {
    const key = `p${percentile}`;
    positionFields[`${key}Position`] = {
      $multiply: [{ $subtract: ["$total", 1] }, percentile / 100],
    };
    selectedRanks.push(
      { $eq: ["$index", { $floor: `$${key}Position` }] },
      { $eq: ["$index", { $ceil: `$${key}Position` }] },
    );
    groupedPercentiles[`${key}Lower`] = {
      $max: { $cond: [{ $eq: ["$index", { $floor: `$${key}Position` }] }, "$responseTime", null] },
    };
    groupedPercentiles[`${key}Upper`] = {
      $max: { $cond: [{ $eq: ["$index", { $ceil: `$${key}Position` }] }, "$responseTime", null] },
    };
    groupedPercentiles[`${key}Position`] = { $max: `$${key}Position` };
  });

  return [
    { $setWindowFields: { sortBy: { responseTime: 1 }, output } },
    { $addFields: { index: { $subtract: ["$rank", 1] }, ...positionFields } },
    { $match: { $expr: { $or: selectedRanks } } },
    { $group: {
      _id: null,
      count: { $max: "$total" },
      successful: { $max: "$successful" },
      failed: { $max: "$failed" },
      minLatency: { $max: "$minLatency" },
      maxLatency: { $max: "$maxLatency" },
      ...groupedPercentiles,
    } },
  ];
}

function percentileValue(summary, name) {
  if (!summary) return 0;
  const position = summary[`${name}Position`] || 0;
  const lower = summary[`${name}Lower`] || 0;
  const upper = summary[`${name}Upper`] || lower;
  return lower + (upper - lower) * (position - Math.floor(position));
}

function summarizeApiDetails(result, threshold) {
  const summary = result.summary?.[0];
  const total = summary?.count || 0;
  const statusTotal = (result.statuses || []).reduce((sum, item) => sum + item.count, 0);
  return {
    totalRequests: total,
    successfulRequests: summary?.successful || 0,
    failedRequests: summary?.failed || 0,
    averageLatency: result.average?.[0]?.averageLatency || 0,
    minLatency: summary?.minLatency || 0,
    maxLatency: summary?.maxLatency || 0,
    p50: percentileValue(summary, "p50"),
    p90: percentileValue(summary, "p90"),
    p95: percentileValue(summary, "p95"),
    p99: percentileValue(summary, "p99"),
    errorRate: total ? ((summary.failed / total) * 100) : 0,
    slowThresholdMs: threshold,
    statusDistribution: (result.statuses || []).map((item) => ({
      category: item._id,
      count: item.count,
      percentage: statusTotal ? (item.count / statusTotal) * 100 : 0,
    })),
  };
}

exports.getDashboard = async (req, res, next) => {
  try {
    const createdAt = getDateRange(req.query);
    const midpoint = new Date((createdAt.$gte.getTime() + createdAt.$lte.getTime()) / 2);
    const threshold = getThreshold(req.query);
    const match = buildMatch(req.query, createdAt, threshold);
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, Number.parseInt(req.query.pageSize, 10) || 25));
    const offset = (page - 1) * pageSize;
    const sortField = ["responseTime", "statusCode", "method"].includes(req.query.sortBy) ? req.query.sortBy : "createdAt";
    const sortDirection = req.query.sortOrder === "asc" ? 1 : -1;
    const safeEndpointFilter = { createdAt };
    if (methodNames.has(String(req.query.method || "").toUpperCase())) {
      safeEndpointFilter.method = String(req.query.method).toUpperCase();
    }
    if (req.query.endpoint) safeEndpointFilter.url = String(req.query.endpoint);
    const endpointSelected = Boolean(req.query.endpoint);
    const networkMatch = { networkError: true };
    const detailsPipeline = [
      { $facet: {
        summary: percentilePipeline(),
        statuses: [
          { $group: { _id: statusCategoryExpression(), count: { $sum: 1 } } },
        ],
        average: [
          { $group: { _id: null, averageLatency: { $avg: "$responseTime" } } },
        ],
      } },
    ];
    const rankingPipeline = [
      { $match: match },
      { $group: {
        _id: { url: "$url", method: "$method" },
        requests: { $sum: 1 },
        averageLatency: { $avg: "$responseTime" },
        failures: { $sum: { $cond: ["$success", 0, 1] } },
      } },
      { $project: {
        endpoint: "$_id.url",
        method: "$_id.method",
        requests: 1,
        averageLatency: { $round: ["$averageLatency", 0] },
        failures: 1,
        errorRate: { $cond: [{ $gt: ["$requests", 0] }, { $multiply: [{ $divide: ["$failures", "$requests"] }, 100] }, 0] },
        _id: 0,
      } },
    ];

    const [result] = await Log.aggregate([
      { $match: { ownerId: req.user.id, createdAt } },
      { $facet: {
        overview: [
          { $match: match },
          { $group: {
            _id: null,
            total: { $sum: 1 },
            successful: { $sum: { $cond: ["$success", 1, 0] } },
            failed: { $sum: { $cond: ["$success", 0, 1] } },
            averageLatency: { $avg: "$responseTime" },
            minLatency: { $min: "$responseTime" },
            maxLatency: { $max: "$responseTime" },
          } },
        ],
        statusDistribution: [
          { $match: match },
          { $group: { _id: statusCategoryExpression(), count: { $sum: 1 } } },
          { $sort: { _id: 1 } },
        ],
        slowApis: [
          { $match: match },
          { $match: { responseTime: { $gte: threshold } } },
          { $group: {
            _id: { url: "$url", method: "$method" },
            requests: { $sum: 1 },
            averageLatency: { $avg: "$responseTime" },
            maxLatency: { $max: "$responseTime" },
            failures: { $sum: { $cond: ["$success", 0, 1] } },
            earlierAverage: { $avg: { $cond: [{ $lt: ["$createdAt", midpoint] }, "$responseTime", null] } },
            recentAverage: { $avg: { $cond: [{ $gte: ["$createdAt", midpoint] }, "$responseTime", null] } },
          } },
          { $sort: { averageLatency: -1 } },
          { $limit: 10 },
        ],
        topFailureApis: [
          ...rankingPipeline,
          { $sort: { errorRate: -1, requests: -1 } },
          { $limit: 10 },
        ],
        topVolumeApis: [
          ...rankingPipeline,
          { $sort: { requests: -1 } },
          { $limit: 10 },
        ],
        requests: [
          { $match: match },
          { $sort: { [sortField]: sortDirection, _id: -1 } },
          { $skip: offset },
          { $limit: pageSize },
          { $project: {
            url: 1, method: 1, statusCode: 1, success: 1, responseTime: 1,
            createdAt: 1, requestId: 1, traceId: 1, spanId: 1, error: 1,
            errorType: 1, networkError: 1, response: 1, responseHeaders: 1,
          } },
        ],
        totalRequests: [
          { $match: match },
          { $count: "count" },
        ],
        latencyTrend: [
          { $match: match },
          { $sort: { createdAt: -1 } },
          { $limit: 300 },
          { $project: {
            url: 1, method: 1, statusCode: 1, success: 1, responseTime: 1,
            createdAt: 1, traceId: 1,
          } },
        ],
        networkErrors: [
          { $match: { ...safeEndpointFilter, ...networkMatch } },
          { $sort: { createdAt: -1 } },
          { $limit: 10 },
          { $project: {
            url: 1, method: 1, responseTime: 1, createdAt: 1, requestId: 1,
            traceId: 1, error: 1, errorType: 1,
          } },
        ],
        networkErrorCount: [
          { $match: { ...safeEndpointFilter, ...networkMatch } },
          { $count: "count" },
        ],
        endpoints: [
          { $group: { _id: "$url" } },
          { $sort: { _id: 1 } },
          { $limit: 500 },
        ],
      } },
    ]).allowDiskUse(true);

    let apiDetailsResult = null;
    if (endpointSelected) {
      const [details] = await Log.aggregate([
        { $match: { ownerId: req.user.id, createdAt } },
        { $match: match },
        ...detailsPipeline,
      ]).allowDiskUse(true);
      apiDetailsResult = details;
    }

    const overview = result.overview[0] || {};
    const statusTotal = result.statusDistribution.reduce((sum, item) => sum + item.count, 0);
    const thresholdSlowApis = result.slowApis.map((item) => ({
      endpoint: item._id.url,
      method: item._id.method,
      requests: item.requests,
      averageLatency: Math.round(item.averageLatency || 0),
      maxLatency: item.maxLatency || 0,
      errorRate: item.requests ? (item.failures / item.requests) * 100 : 0,
      latencyTrend: item.earlierAverage && item.recentAverage > item.earlierAverage * 1.2 ? "increasing" : "stable",
      isSlow: (item.averageLatency || 0) >= threshold,
    }));
    const apiDetails = endpointSelected && apiDetailsResult
      ? summarizeApiDetails(apiDetailsResult, threshold)
      : null;

    res.json({
      filters: {
        range: req.query.range || "24h",
        endpoint: req.query.endpoint || "",
        method: req.query.method || "",
        statusClass: req.query.statusClass || "",
        slowThresholdMs: threshold,
      },
      overview: {
        totalRequests: overview.total || 0,
        successfulRequests: overview.successful || 0,
        failedRequests: overview.failed || 0,
        averageLatency: Math.round(overview.averageLatency || 0),
        minLatency: overview.minLatency || 0,
        maxLatency: overview.maxLatency || 0,
        errorRate: overview.total ? (overview.failed / overview.total) * 100 : 0,
      },
      statusDistribution: result.statusDistribution.map((item) => ({
        category: item._id,
        count: item.count,
        percentage: statusTotal ? (item.count / statusTotal) * 100 : 0,
      })),
      latencyTrend: result.latencyTrend.reverse().map((item) => ({
        ...item,
        latency: item.responseTime,
        timestamp: item.createdAt,
        slow: item.responseTime >= threshold,
      })),
      slowApis: thresholdSlowApis,
      topFailureApis: result.topFailureApis,
      topVolumeApis: result.topVolumeApis,
      networkErrors: result.networkErrors,
      networkErrorCount: result.networkErrorCount[0]?.count || 0,
      endpoints: result.endpoints.map((item) => item._id).filter(Boolean),
      requests: {
        items: result.requests,
        page,
        pageSize,
        sortBy: sortField,
        sortOrder: sortDirection === 1 ? "asc" : "desc",
        total: result.totalRequests[0]?.count || 0,
        totalPages: Math.ceil((result.totalRequests[0]?.count || 0) / pageSize),
      },
      apiDetails,
    });
  } catch (error) {
    if (error.status && error.status < 500) {
      return res.status(error.status).json({ error: error.message });
    }
    return next(error);
  }
};

