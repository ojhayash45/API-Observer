const express = require("express");
const router = express.Router();
const controller = require("../controllers/traceController");

router.get("/:traceId", controller.getTrace);

module.exports = router;
