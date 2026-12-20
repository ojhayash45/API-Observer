const express = require("express");
const router = express.Router();
const controller = require("../controllers/analyticsController");

router.get("/", controller.getDashboard);

module.exports = router;
