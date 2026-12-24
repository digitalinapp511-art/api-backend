const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getAllVratKathas,
    getVratKathaById,
    createVratKatha,
    updateVratKatha,
    deleteVratKatha
} = require("../controllers/vratKathaController");

router.get("/", getAllVratKathas);
router.get("/:id", getVratKathaById);
router.post("/", authMiddleware, createVratKatha);
router.put("/:id", authMiddleware, validateObjectId("id"), updateVratKatha);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteVratKatha);

module.exports = router;
