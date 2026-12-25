const QuizQuestion = require("../models/QuizQuestion");
const UserProgress = require("../models/UserProgress");

exports.getQuestions = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.category && req.query.category !== "All" && req.query.category !== "सभी") {
            filter.category = req.query.category;
        }
        const limit = Math.min(Number(req.query.limit) || 20, 50);
        const questions = await QuizQuestion.find(filter)
            .sort({ createdAt: -1 })
            .limit(limit);
        return res.status(200).json({ success: true, count: questions.length, questions });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.createQuestion = async (req, res) => {
    try {
        const { category, question, options, correctIndex, explanation, difficulty } = req.body || {};
        if (!category || !question || !Array.isArray(options) || options.length < 2 || correctIndex === undefined) {
            return res.status(400).json({
                success: false,
                message: "category, question, options (>=2), and correctIndex are required"
            });
        }
        if (correctIndex < 0 || correctIndex >= options.length) {
            return res.status(400).json({
                success: false,
                message: "correctIndex out of options range"
            });
        }
        const created = await QuizQuestion.create({
            category,
            question,
            options,
            correctIndex,
            explanation,
            difficulty
        });
        return res.status(201).json({ success: true, question: created });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.deleteQuestion = async (req, res) => {
    try {
        const deleted = await QuizQuestion.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Question not found" });
        }
        return res.status(200).json({ success: true, message: "Question deleted" });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.submitQuizScore = async (req, res) => {
    try {
        const body = req.body || {};
        const { answers } = body; // [{ questionId, selectedIndex }]
        let score = 0;
        let correctCount = 0;

        if (Array.isArray(answers) && answers.length > 0) {
            const ids = answers.map((a) => a.questionId).filter(Boolean);
            const questions = await QuizQuestion.find({ _id: { $in: ids } });
            const map = new Map(questions.map((q) => [q._id.toString(), q]));
            for (const ans of answers) {
                const q = map.get(String(ans.questionId));
                if (q && Number(ans.selectedIndex) === q.correctIndex) {
                    correctCount += 1;
                    score += 10;
                }
            }
        } else if (typeof body.score === "number" && body.score >= 0) {
            score = Math.min(body.score, 500);
        }

        const progress = await UserProgress.findOneAndUpdate(
            { user: req.user._id },
            {
                $inc: { punyaPoints: score },
                $max: { quizHighScore: score }
            },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({
            success: true,
            score,
            correctCount,
            quizHighScore: progress.quizHighScore,
            punyaPoints: progress.punyaPoints
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.getLeaderboard = async (req, res) => {
    try {
        const top = await UserProgress.find({ quizHighScore: { $gt: 0 } })
            .sort({ quizHighScore: -1, punyaPoints: -1 })
            .limit(20)
            .populate("user", "name");

        const leaderboard = top.map((entry, idx) => ({
            rank: idx + 1,
            name: entry.user?.name || "भक्त",
            quizHighScore: entry.quizHighScore,
            punyaPoints: entry.punyaPoints
        }));

        return res.status(200).json({ success: true, leaderboard });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
