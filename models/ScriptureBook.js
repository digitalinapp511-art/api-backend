const mongoose = require("mongoose");

const bookPageSchema = new mongoose.Schema(
    {
        pageNumber: { type: Number, required: true },
        heading: { type: String, default: "", trim: true },
        content: { type: String, required: true }
    },
    { _id: false }
);

const scriptureBookSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true },
        subtitle: { type: String, default: "", trim: true },
        category: {
            type: String,
            enum: ["gita", "ramayan", "puran", "chalisa", "stotra", "other"],
            default: "gita"
        },
        icon: { type: String, default: "📖", trim: true },
        color: { type: String, default: "#E87522", trim: true },
        coverImageUrl: { type: String, default: "", trim: true },
        pdfUrl: { type: String, default: "", trim: true },
        pages: { type: [bookPageSchema], default: [] },
        totalPages: { type: Number, default: 0 },
        order: { type: Number, default: 0 },
        isActive: { type: Boolean, default: true }
    },
    { timestamps: true }
);

scriptureBookSchema.index({ order: 1, createdAt: -1 });

module.exports = mongoose.model("ScriptureBook", scriptureBookSchema);
