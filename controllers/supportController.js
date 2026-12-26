const jwt = require("jsonwebtoken");
const SupportTicket = require("../models/SupportTicket");

const VALID_CATEGORIES = ["technical", "payment", "content", "account", "suggestion", "other"];
const VALID_PRIORITIES = ["low", "medium", "high"];
const VALID_STATUSES = ["open", "in_progress", "resolved", "closed"];

const generateTicketId = () => {
    const suffix = Math.floor(100000 + Math.random() * 900000);
    const ts = String(Date.now()).slice(-3);
    return `DB-${ts}${suffix}`.slice(0, 12);
};

const extractOptionalUserId = (req) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith("Bearer ") || !process.env.JWT_SECRET) {
            return null;
        }
        const token = authHeader.split(" ")[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        return decoded.id || decoded._id || decoded.userId || null;
    } catch {
        return null;
    }
};

// Public / Logged-in user: Create support ticket
exports.createTicket = async (req, res) => {
    try {
        const body = req.body || {};
        const name = String(body.name || "").trim();
        const email = String(body.email || "").trim();
        const phone = String(body.phone || "").trim();
        const subject = String(body.subject || "").trim();
        const message = String(body.message || "").trim();
        const screenshotUrl = String(body.screenshotUrl || "").trim();
        const category = VALID_CATEGORIES.includes(body.category) ? body.category : "other";
        const priority = VALID_PRIORITIES.includes(body.priority) ? body.priority : "medium";

        if (!name || !subject || !message) {
            return res.status(400).json({
                success: false,
                message: "name, subject, and message are required"
            });
        }

        const userId = extractOptionalUserId(req);
        const ticket = await SupportTicket.create({
            ticketId: generateTicketId(),
            user: userId,
            name,
            email,
            phone,
            category,
            priority,
            subject,
            message,
            screenshotUrl,
            status: "open",
            replies: []
        });

        return res.status(201).json({
            success: true,
            message: "Support ticket submitted successfully",
            ticket
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Logged-in user: List own support tickets
exports.getMyTickets = async (req, res) => {
    try {
        const tickets = await SupportTicket.find({ user: req.user._id }).sort({ createdAt: -1 });
        return res.status(200).json({
            success: true,
            count: tickets.length,
            tickets
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Logged-in user: Reply to own support ticket
exports.addUserReply = async (req, res) => {
    try {
        const body = req.body || {};
        const message = String(body.message || "").trim();
        if (!message) {
            return res.status(400).json({
                success: false,
                message: "reply message is required"
            });
        }

        const ticket = await SupportTicket.findOne({
            _id: req.params.id,
            user: req.user._id
        });
        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Support ticket not found"
            });
        }

        ticket.replies.push({
            sender: "user",
            senderName: req.user.name || ticket.name || "User",
            message,
            createdAt: new Date()
        });
        if (ticket.status === "resolved" || ticket.status === "closed") {
            ticket.status = "open";
        }
        await ticket.save();

        return res.status(200).json({
            success: true,
            message: "Reply added",
            ticket
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: List all tickets with filters & stats
exports.getAllTickets = async (req, res) => {
    try {
        const filter = {};
        if (req.query.status && req.query.status !== "all" && VALID_STATUSES.includes(req.query.status)) {
            filter.status = req.query.status;
        }
        if (req.query.category && req.query.category !== "all" && VALID_CATEGORIES.includes(req.query.category)) {
            filter.category = req.query.category;
        }
        if (req.query.search && String(req.query.search).trim()) {
            const q = String(req.query.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
            const rx = new RegExp(q, "i");
            filter.$or = [
                { ticketId: rx },
                { name: rx },
                { email: rx },
                { subject: rx },
                { message: rx }
            ];
        }

        const [tickets, statusBuckets] = await Promise.all([
            SupportTicket.find(filter)
                .populate("user", "name email")
                .sort({ createdAt: -1 }),
            SupportTicket.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } }
            ])
        ]);

        const stats = { total: 0, open: 0, in_progress: 0, resolved: 0, closed: 0 };
        for (const bucket of statusBuckets) {
            if (bucket._id && stats[bucket._id] !== undefined) {
                stats[bucket._id] = bucket.count;
            }
            stats.total += bucket.count;
        }

        return res.status(200).json({
            success: true,
            count: tickets.length,
            stats,
            tickets
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Update status, priority, and/or add admin reply
exports.updateTicket = async (req, res) => {
    try {
        const body = req.body || {};
        const ticket = await SupportTicket.findById(req.params.id);
        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Support ticket not found"
            });
        }

        if (body.status && VALID_STATUSES.includes(body.status)) {
            ticket.status = body.status;
        }
        if (body.priority && VALID_PRIORITIES.includes(body.priority)) {
            ticket.priority = body.priority;
        }
        if (body.adminReply && String(body.adminReply).trim()) {
            ticket.replies.push({
                sender: "admin",
                senderName: req.admin?.name || req.admin?.email || "Support Team",
                message: String(body.adminReply).trim(),
                createdAt: new Date()
            });
            if (!body.status && ticket.status === "open") {
                ticket.status = "in_progress";
            }
        }

        await ticket.save();
        return res.status(200).json({
            success: true,
            message: "Support ticket updated",
            ticket
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Delete ticket
exports.deleteTicket = async (req, res) => {
    try {
        const deleted = await SupportTicket.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "Support ticket not found"
            });
        }
        return res.status(200).json({
            success: true,
            message: "Support ticket deleted"
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
