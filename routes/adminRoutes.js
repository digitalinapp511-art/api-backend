
const express = require("express");
const router = express.Router();

// Controllers
const {
    adminLogin
} = require("../controllers/adminController");

const {
    getAllUsers,
    getUserById,
    blockUser,
    unblockUser
} = require("../controllers/adminUserController");

// Admin Authentication Middleware
const authMiddleware = require("../middleware/authMiddleware");

// =====================================
// ADMIN LOGIN
// =====================================

router.post("/login", adminLogin);

// =====================================
// USER MANAGEMENT
// =====================================

// Get All Users
router.get(
    "/users",
    authMiddleware,
    getAllUsers
);

// Get Single User
router.get(
    "/users/:id",
    authMiddleware,
    getUserById
);

// Block User
router.put(
    "/users/:id/block",
    authMiddleware,
    blockUser
);

// Unblock User
router.put(
    "/users/:id/unblock",
    authMiddleware,
    unblockUser
);

module.exports = router;
