
const mongoose = require("mongoose");

const wallpaperSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: true,
            trim: true
        },

        category: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Category",
            default: null
        },

        categoryName: {
            type: String,
            default: "",
            trim: true
        },

        image: {
            url: {
                type: String,
                required: true
            },

            public_id: {
                type: String,
                required: true
            }
        }
    },
    {
        timestamps: true
    }
);

module.exports = mongoose.model("Wallpaper", wallpaperSchema);
