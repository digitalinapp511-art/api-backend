const cloudinary = require("../config/cloudinary");

const uploadFile = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select an image, audio, or video"
            });
        }

        const mime = String(req.file.mimetype || "").toLowerCase();
        const originalName = String(req.file.originalname || "").toLowerCase();
        const isImage = mime.startsWith("image/");
        const isVideo = mime.startsWith("video/");
        const isAudio =
            mime.startsWith("audio/") ||
            /\.(mp3|wav|m4a|ogg|aac|flac)$/.test(originalName);

        if (!isImage && !isVideo && !isAudio) {
            return res.status(400).json({
                success: false,
                message: "Only images, audio (MP3/WAV/M4A), and videos are allowed"
            });
        }

        // Cloudinary stores audio files under resource_type "video"
        const resourceType = isVideo || isAudio ? "video" : "image";

        const result = await new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder: "divine_bhakti",
                    resource_type: resourceType
                },
                (error, result) => {
                    if (error) {
                        reject(error);
                    } else {
                        resolve(result);
                    }
                }
            );

            stream.end(req.file.buffer);
        });

        res.status(200).json({
            success: true,
            message: "File uploaded successfully",
            file: {
                url: result.secure_url,
                public_id: result.public_id,
                resource_type: result.resource_type
            }
        });

    } catch (error) {
        console.log("Upload Error:", error.message);

        res.status(500).json({
            success: false,
            message: "File upload failed"
        });
    }
};

module.exports = { uploadFile };