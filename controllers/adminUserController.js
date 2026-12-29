
const User = require("../models/User");
const UserProgress = require("../models/UserProgress");
const mongoose = require("mongoose");

const escapeRegex = (str) => String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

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

        // Search by name or email (safely escaped)
        if (search && String(search).trim()) {
            const safeSearch = escapeRegex(String(search).trim());
            filter.$or = [
                { name: { $regex: safeSearch, $options: "i" } },
                { email: { $regex: safeSearch, $options: "i" } }
            ];
        }

        // Filter by status
        if (status === "active") {
            filter.isBlocked = false;
        } else if (status === "blocked") {
            filter.isBlocked = true;
        }

        const totalFiltered = await User.countDocuments(filter);

        const rawUsers = await User.find(filter)
            .select("-password")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const userIds = rawUsers.map((u) => u._id);
        const progressDocs = await UserProgress.find({ user: { $in: userIds } })
            .select("user ishtaDevtaName jaapToday jaapTotal jaapStreak punyaPoints likhitTotal quizHighScore referralCode referralCount")
            .lean();
        const progressMap = new Map(
            progressDocs.map((p) => [String(p.user), p])
        );

        const users = rawUsers.map((u) => {
            const p = progressMap.get(String(u._id));
            return {
                ...u,
                progress: p
                    ? {
                          ishtaDevtaName: p.ishtaDevtaName || "श्री राम",
                          jaapToday: p.jaapToday || 0,
                          jaapTotal: p.jaapTotal || 0,
                          jaapStreak: p.jaapStreak || 1,
                          punyaPoints: p.punyaPoints || 0,
                          likhitTotal: p.likhitTotal || 0,
                          quizHighScore: p.quizHighScore || 0,
                          referralCode: p.referralCode || "",
                          referralCount: p.referralCount || 0
                      }
                    : null
            };
        });

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

        const [activeUsers, blockedUsers, todaySignups, weekSignups] = await Promise.all([
            User.countDocuments({ isBlocked: false }),
            User.countDocuments({ isBlocked: true }),
            User.countDocuments({ createdAt: { $gte: startOfToday } }),
            User.countDocuments({ createdAt: { $gte: sevenDaysAgo } })
        ]);

        return res.status(200).json({
            success: true,
            message: "Users fetched successfully",

            statistics: {
                totalUsers: activeUsers + blockedUsers,
                activeUsers,
                blockedUsers,
                todaySignups,
                weekSignups
            },

            pagination: {
                currentPage: page,
                totalPages: Math.max(1, Math.ceil(totalFiltered / limit)),
                totalUsers: totalFiltered,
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

        const user = await User.findById(id).select("-password").lean();

        if (!user) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        const progress = await UserProgress.findOne({ user: user._id }).lean();

        return res.status(200).json({
            success: true,
            message: "User details fetched successfully",
            user: {
                ...user,
                progress: progress || null
            }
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
