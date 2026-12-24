const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getAllPosters,
    createPoster,
    updatePoster,
    deletePoster
} = require("../controllers/posterController");

router.get("/", getAllPosters);
router.post("/", authMiddleware, createPoster);
router.put("/:id", authMiddleware, validateObjectId("id"), updatePoster);
router.delete("/:id", authMiddleware, validateObjectId("id"), deletePoster);

module.exports = router;
