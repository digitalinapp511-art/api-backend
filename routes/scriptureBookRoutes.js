const express = require("express");
const router = express.Router();

const authMiddleware = require("../middleware/authMiddleware");
const validateObjectId = require("../middleware/validateObjectId");
const upload = require("../middleware/upload");
const {
    getAllBooks,
    getBookById,
    uploadPdfAndExtract,
    createBook,
    updateBook,
    deleteBook
} = require("../controllers/scriptureBookController");

// Public APIs
router.get("/", getAllBooks);
router.get("/:id", validateObjectId("id"), getBookById);

// Admin APIs
router.post("/upload-pdf", authMiddleware, upload.single("pdf"), uploadPdfAndExtract);
router.post("/", authMiddleware, createBook);
router.put("/:id", authMiddleware, validateObjectId("id"), updateBook);
router.delete("/:id", authMiddleware, validateObjectId("id"), deleteBook);

module.exports = router;
