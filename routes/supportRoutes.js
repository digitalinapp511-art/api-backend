const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const userAuthMiddleware = require("../middleware/userAuthMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    createTicket,
    getMyTickets,
    addUserReply,
    getAllTickets,
    updateTicket,
    deleteTicket
} = require("../controllers/supportController");

// User / Public APIs
router.post("/", createTicket);
router.get("/my", userAuthMiddleware, getMyTickets);
router.post("/:id/reply", userAuthMiddleware, validateObjectId("id"), addUserReply);

// Admin APIs
router.get("/", authMiddleware, getAllTickets);
router.put("/:id", authMiddleware, validateObjectId("id"), updateTicket);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteTicket);

module.exports = router;
