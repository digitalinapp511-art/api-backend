const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getAllItems,
    createItem,
    deleteItem
} = require("../controllers/balSanskarController");

router.get("/", getAllItems);
router.post("/", authMiddleware, createItem);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteItem);

module.exports = router;
