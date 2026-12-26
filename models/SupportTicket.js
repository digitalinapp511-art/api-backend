const mongoose = require("mongoose");

const replySchema = new mongoose.Schema(
    {
        sender: {
            type: String,
            enum: ["user", "admin"],
            required: true
        },
        senderName: {
            type: String,
            default: "",
            trim: true
        },
        message: {
            type: String,
            required: true,
            trim: true
        },
        createdAt: {
            type: Date,
            default: Date.now
        }
    },
    { _id: false }
);

const supportTicketSchema = new mongoose.Schema(
    {
        ticketId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null
        },
        name: {
            type: String,
            required: true,
            trim: true
        },
        email: {
            type: String,
            default: "",
            trim: true
        },
        phone: {
            type: String,
            default: "",
            trim: true
        },
        category: {
            type: String,
            enum: ["technical", "payment", "content", "account", "suggestion", "other"],
            default: "other"
        },
        priority: {
            type: String,
            enum: ["low", "medium", "high"],
            default: "medium"
        },
        subject: {
            type: String,
            required: true,
            trim: true
        },
        message: {
            type: String,
            required: true,
            trim: true
        },
        screenshotUrl: {
            type: String,
            default: "",
            trim: true
        },
        status: {
            type: String,
            enum: ["open", "in_progress", "resolved", "closed"],
            default: "open"
        },
        replies: {
            type: [replySchema],
            default: []
        }
    },
    { timestamps: true }
);

supportTicketSchema.index({ user: 1, createdAt: -1 });
supportTicketSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("SupportTicket", supportTicketSchema);
