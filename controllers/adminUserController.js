
const User = require("../models/User");
const mongoose = require("mongoose");

// =====================================
// GET ALL USERS
// =====================================

const getAllUsers = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 10));
        const skip = (page - 1) * limit;

        const { search, status } = req.query;

        let filter = {};

        // Search by name or email
        if (search) {
            filter.$or = [
                { name: { $regex: search, $options: "i" } },
                { email: { $regex: search, $options: "i" } }
            ];
        }

        // Filter by status
        if (status === "active") {
            filter.isBlocked = false;
        } else if (status === "blocked") {
            filter.isBlocked = true;
        }

        const totalUsers = await User.countDocuments(filter);

        const users = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit);

        const activeUsers = await User.countDocuments({
            isBlocked: false
        });

        const blockedUsers = await User.countDocuments({
            isBlocked: true
        });

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully",

            statistics: {
                totalUsers: activeUsers + blockedUsers,
                activeUsers,
                blockedUsers
            },

            pagination: {
                currentPage: page,
                totalPages: Math.ceil(totalUsers / limit),
                totalUsers,
                limit
            },

            users
        });

    } catch (error) {
        console.error("Get All Users Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch users"
        });
    }
};


// =====================================
// GET SINGLE USER
// =====================================

const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const user = await User.findById(id).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "User details fetched successfully",
            user
        });

    } catch (error) {
        console.error("Get User Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch user"
        });
    }
};


// =====================================
// BLOCK USER
// =====================================

const blockUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const user = await User.findByIdAndUpdate(
            id,
            { isBlocked: true },
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "User blocked successfully",
            user
        });

    } catch (error) {
        console.error("Block User Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to block user"
        });
    }
};


// =====================================
// UNBLOCK USER
// =====================================

const unblockUser = async (req, res) => {
    try {
        const { id } = req.params;

        if (!mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const user = await User.findByIdAndUpdate(
            id,
            { isBlocked: false },
            { new: true, runValidators: true }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            message: "User unblocked successfully",
            user
        });

    } catch (error) {
        console.error("Unblock User Error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to unblock user"
        });
    }
};


// =====================================
// EXPORT
// =====================================

module.exports = {
    getAllUsers,
    getUserById,
    blockUser,
    unblockUser
};
