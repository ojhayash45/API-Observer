const express = require("express");
const router = express.Router();
const controller = require("../controllers/logController");
const historyDeleteAuth = require("../middlewares/historyAuth");

// ✅ Get all logs (history)
router.get("/stats", controller.getStats);
router.get("/", controller.getLogs);
router.get("/:id", controller.getLogById);

// ✅ Delete a single log record by MongoDB ObjectId
router.delete("/:id", historyDeleteAuth, controller.deleteLog);

module.exports = router;