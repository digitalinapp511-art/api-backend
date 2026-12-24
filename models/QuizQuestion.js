const mongoose = require("mongoose");

const quizQuestionSchema = new mongoose.Schema(
    {
        category: { type: String, required: true, trim: true },
        question: { type: String, required: true, trim: true },
        options: {
            type: [String],
            required: true,
            validate: (v) => Array.isArray(v) && v.length >= 2
        },
        correctIndex: { type: Number, required: true, min: 0 },
        explanation: { type: String, default: "", trim: true },
        difficulty: {
            type: String,
            enum: ["easy", "medium", "hard"],
            default: "easy"
        },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

module.exports = mongoose.model("QuizQuestion", quizQuestionSchema);
