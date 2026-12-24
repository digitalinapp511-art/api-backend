const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const userAuthMiddleware = require("../middleware/userAuthMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getAllStatusReels,
    createStatusReel,
    toggleLikeReel,
    deleteStatusReel
} = require("../controllers/statusReelController");

router.get("/", getAllStatusReels);
router.post("/:id/like", userAuthMiddleware, validateObjectId("id"), toggleLikeReel);
router.post("/", authMiddleware, createStatusReel);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteStatusReel);

module.exports = router;
