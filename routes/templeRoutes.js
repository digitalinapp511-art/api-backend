const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getAllTemples,
    getTempleById,
    createTemple,
    updateTemple,
    deleteTemple
} = require("../controllers/templeController");

router.get("/", getAllTemples);
router.get("/:id", validateObjectId("id"), getTempleById);
router.post("/", authMiddleware, createTemple);
router.put("/:id", authMiddleware, validateObjectId("id"), updateTemple);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteTemple);

module.exports = router;
