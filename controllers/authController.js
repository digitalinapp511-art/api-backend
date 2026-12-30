
const User = require("../models/User");
const Subscription = require("../models/Subscription");

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { sendMetaEvent } = require("../utils/metaCapi");

// =====================================
// SIGNUP
// =====================================

const signup = async (req, res) => {
    try {
        const { name, email, password } = req.body;

        if (!name || !email || !password) {
            return res.status(400).json({
                success: false,
                message: "All fields are required"
            });
        }

        const normalizedEmail = email.trim().toLowerCase();

        // Check existing user
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already registered"
            });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create user
        const user = await User.create({
            name,
            email: normalizedEmail,
            password: hashedPassword
        });

        // Auto-issue JWT token on signup so user does not need to login again
        const token = process.env.JWT_SECRET
            ? jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
                  expiresIn: "7d"
              })
            : null;

        // Server-side Meta Conversions API: CompleteRegistration (non-blocking)
        sendMetaEvent({
            eventName: "CompleteRegistration",
            eventId: `reg_${user._id}`,
            req,
            user: { userId: user._id, name: user.name, email: user.email },
            customData: { registration_method: "email", status: true }
        });

        return res.status(201).json({
            success: true,
            message: "Registration successful",
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email
            }
        });

    } catch (error) {
        console.error("Signup Error:", error);

        return res.status(500).json({
            success: false,
            message: "Signup failed"
        });
    }
};


// =====================================
// LOGIN
// =====================================

const login = async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Email and password are required"
            });
        }

        // Find user
        const normalizedEmail = email.trim().toLowerCase();

        const user = await User.findOne({
            email: normalizedEmail
        });

        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // Verify password
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        // =================================
        // CHECK BLOCKED USER
        // =================================

        if (user.isBlocked) {
            return res.status(403).json({
                success: false,
                message: "Your account has been blocked. Please contact admin."
            });
        }

        // =================================
        // UPDATE LAST LOGIN
        // =================================

        user.lastLoginAt = new Date();

        await user.save();

        // =================================
        // GENERATE JWT TOKEN
        // =================================

        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                success: false,
                message: "Server configuration error: JWT_SECRET is missing in environment variables."
            });
        }

        const token = jwt.sign(
            {
                id: user._id
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "7d"
            }
        );

        // =================================
        // CHECK USER SUBSCRIPTION
        // =================================

        const subscription = await Subscription.findOne({
            userId: user._id
        })
            .populate(
                "planId",
                "name code amount durationDays"
            )
            .sort({ createdAt: -1 });

        const currentDate = new Date();

        const isSubscriptionActive =
            subscription &&
            subscription.status === "active" &&
            subscription.endDate > currentDate;

        // Server-side Meta Conversions API: Login (non-blocking)
        sendMetaEvent({
            eventName: "Login",
            eventId: `login_${user._id}_${Date.now()}`,
            req,
            user: { userId: user._id, name: user.name, email: user.email },
            customData: { method: "email" }
        });

        // =================================
        // LOGIN RESPONSE
        // =================================

        return res.status(200).json({
            success: true,
            message: "Login successful",

            token,

            user: {
                id: user._id,
                name: user.name,
                email: user.email
            },

            subscription: {
                hasSubscription: !!subscription,
                isActive: !!isSubscriptionActive,

                status: !subscription
                    ? "not_subscribed"
                    : isSubscriptionActive
                        ? "active"
                        : subscription.endDate <= currentDate
                            ? "expired"
                            : subscription.status,

                plan: subscription?.planId || null,

                startDate: subscription?.startDate || null,

                endDate: subscription?.endDate || null
            },

            nextStep: isSubscriptionActive
                ? "HOME"
                : "PAYMENT"
        });

    } catch (error) {
        console.error("Login Error:", error);

        return res.status(500).json({
            success: false,
            message: "Login failed"
        });
    }
};


// =====================================
// EXPORT
// =====================================

module.exports = {
    signup,
    login
};
