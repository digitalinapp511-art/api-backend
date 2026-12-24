const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const userAuthMiddleware = require("../middleware/userAuthMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const {
    getQuestions,
    createQuestion,
    deleteQuestion,
    submitQuizScore,
    getLeaderboard
} = require("../controllers/quizController");

router.get("/questions", getQuestions);
router.get("/leaderboard", getLeaderboard);
router.post("/submit", userAuthMiddleware, submitQuizScore);
router.post("/questions", authMiddleware, createQuestion);
router.delete("/questions/:id", authMiddleware, validateObjectId("id"), deleteQuestion);

module.exports = router;
