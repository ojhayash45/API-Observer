const mongoose = require("mongoose");

const logSchema = new mongoose.Schema({
  ownerId: { type: String, required: true, immutable: true, index: true },
  requestId: { type: String, required: true, index: true },
  url: { type: String, required: true, index: true },
  method: { type: String, required: true, enum: ["GET", "POST", "PUT", "PATCH", "DELETE"], index: true },
  statusCode: { type: Number, index: true },
  status: Number,
  responseTime: { type: Number, required: true },
  requestSize: { type: Number, default: 0 },
  responseSize: { type: Number, default: 0 },
  success: { type: Boolean, required: true, index: true },
  traceId: { type: String, index: true },
  spanId: String,
  startedAt: { type: Date, index: true },
  completedAt: Date,
  networkError: { type: Boolean, default: false, index: true },
  errorType: String,
  traceStatus: { type: String, enum: ["pending", "available", "not_available"], default: "pending" },
  sanitizedRequestMetadata: Object,
  error: Object,
  response: mongoose.Schema.Types.Mixed,
  responseHeaders: Object,
  steps: [{ step: String, time: Number }],
}, { timestamps: true });

logSchema.index({ ownerId: 1, createdAt: -1 });
logSchema.index({ ownerId: 1, traceId: 1 });
logSchema.index({ createdAt: -1, url: 1, method: 1 });

module.exports = mongoose.model("Log", logSchema);