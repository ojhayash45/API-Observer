const express = require("express");
const router = express.Router();
const controller = require("../controllers/collectionController");

router.post("/", controller.createCollection);
router.get("/", controller.getCollections);
router.get("/:id/requests", controller.getRequests);
router.delete("/:id", controller.deleteCollection);

module.exports = router;