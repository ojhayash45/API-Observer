const express = require("express");
const router = express.Router();
const controller = require("../controllers/requestController");

router.post("/execute", controller.executeRequest);
router.post("/", controller.createRequest);
router.post("/:id/run", controller.runRequest);
router.post("/save/:collectionId", controller.saveToCollection);

module.exports = router;