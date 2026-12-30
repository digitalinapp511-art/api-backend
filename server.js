require("dotenv").config();

const express = require("express");
const cors = require("cors");

const connectDB = require("./config/db");

// Routes
const authRoutes = require("./routes/authRoutes");
const adminRoutes = require("./routes/adminRoutes");
const uploadRoutes = require("./routes/uploadRoutes");

const categoryRoutes = require("./routes/categoryRoutes");
const subcategoryRoutes = require("./routes/subcategoryRoutes");
const contentRoutes = require("./routes/contentRoutes");

const wallpaperRoutes = require("./routes/wallpaperRoutes");
const ringtoneRoutes = require("./routes/ringtoneRoutes");
const mantraRoutes = require("./routes/mantraRoutes");
const sliderRoutes = require("./routes/sliderRoutes");

// Payment & Subscription Routes
const planRoutes = require("./routes/planRoutes");
const paymentRoutes = require("./routes/paymentRoutes");
const subscriptionRoutes = require("./routes/subscriptionRoutes");
const prayerRoutes = require("./routes/prayerRoutes");
const bhajanRoutes = require("./routes/bhajanRoutes");

// New Feature Routes
const posterRoutes = require("./routes/posterRoutes");
const statusReelRoutes = require("./routes/statusReelRoutes");
const templeRoutes = require("./routes/templeRoutes");
const quizRoutes = require("./routes/quizRoutes");
const vratKathaRoutes = require("./routes/vratKathaRoutes");
const balSanskarRoutes = require("./routes/balSanskarRoutes");
const panchangRoutes = require("./routes/panchangRoutes");
const progressRoutes = require("./routes/progressRoutes");
const aiRoutes = require("./routes/aiRoutes");
const shlokaRoutes = require("./routes/shlokaRoutes");
const supportRoutes = require("./routes/supportRoutes");
const scriptureBookRoutes = require("./routes/scriptureBookRoutes");
const notificationRoutes = require("./routes/notificationRoutes");
const mandirRoutes = require("./routes/mandirRoutes");
const referralRoutes = require("./routes/referralRoutes");
const aiSuiteRoutes = require("./routes/aiSuiteRoutes");
const aiAdvancedRoutes = require("./routes/aiAdvancedRoutes");
const analyticsRoutes = require("./routes/analyticsRoutes");
const appConfigRoutes = require("./routes/appConfigRoutes");
const metaRoutes = require("./routes/metaRoutes");

const app = express();

// Middleware
app.use(cors());
app.use(express.json({ limit: "10mb" }));

// Database Connection
connectDB();

if (!process.env.JWT_SECRET) {
    console.warn("WARNING: JWT_SECRET is not set. Admin/User login will fail until configured.");
}

// Authentication Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", uploadRoutes);

// Content Routes
app.use("/api/categories", categoryRoutes);
app.use("/api/subcategories", subcategoryRoutes);
app.use("/api/content", contentRoutes);
app.use("/api/wallpapers", wallpaperRoutes);
app.use("/api/ringtones", ringtoneRoutes);
app.use("/api/mantras", mantraRoutes);
app.use("/api/sliders", sliderRoutes);

// Payment Routes
app.use("/api/plans", planRoutes);
app.use("/api/payment", paymentRoutes);
app.use("/api/subscription", subscriptionRoutes);
app.use("/api/prayers", prayerRoutes);
app.use("/api/bhajans", bhajanRoutes);

// New Feature APIs
app.use("/api/posters", posterRoutes);
app.use("/api/status-reels", statusReelRoutes);
app.use("/api/temples", templeRoutes);
app.use("/api/quiz", quizRoutes);
app.use("/api/vrat-katha", vratKathaRoutes);
app.use("/api/bal-sanskar", balSanskarRoutes);
app.use("/api/panchang", panchangRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/shlokas", shlokaRoutes);
app.use("/api/support", supportRoutes);
app.use("/api/books", scriptureBookRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/mandir", mandirRoutes);
app.use("/api/referral", referralRoutes);
app.use("/api/ai-suite", aiSuiteRoutes);
app.use("/api/ai-advanced", aiAdvancedRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/app-config", appConfigRoutes);
app.use("/api/meta", metaRoutes);
app.use("/api", progressRoutes);

// Health Check
app.get("/", (req, res) => {
    res.status(200).json({
        success: true,
        message: "Divine Bhakti Backend Running Successfully"
    });
});

app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: "API endpoint not found"
    });
});

app.use((error, req, res, next) => {
    const status = Number.isInteger(error.status) &&
        error.status >= 400 &&
        error.status < 500
        ? error.status
        : 500;

    if (status === 500) {
        console.error("Unhandled API Error:", error);
    }

    return res.status(status).json({
        success: false,
        message: status < 500 ? error.message : "Internal server error"
    });
});

// Server
const PORT = process.env.PORT || 7003;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
