const { PDFParse } = require("pdf-parse");
const cloudinary = require("../config/cloudinary");
const ScriptureBook = require("../models/ScriptureBook");

const VALID_CATEGORIES = ["gita", "ramayan", "puran", "chalisa", "stotra", "other"];
const HEADING_REGEX = /^(अध्याय|अध्यायः|काण्ड|कांड|सर्ग|Chapter|CHAPTER|प्रकरण|पाठ|॥\s*अथ)/i;

const cleanPageText = (raw = "") => {
    return String(raw)
        .replace(/\r\n/g, "\n")
        .replace(/\r/g, "\n")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim();
};

const detectHeading = (text, pageNumber) => {
    const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
    for (const line of lines.slice(0, 4)) {
        if (HEADING_REGEX.test(line) && line.length <= 90) {
            return line;
        }
    }
    return `पृष्ठ ${pageNumber}`;
};

const paginateLongText = (rawText, maxChars = 1200) => {
    const cleaned = cleanPageText(rawText);
    if (!cleaned) return [];

    const paragraphs = cleaned.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    const chunks = [];
    let current = "";

    for (const para of paragraphs) {
        if (current && (current.length + para.length + 2) > maxChars) {
            chunks.push(current.trim());
            current = para;
        } else {
            current = current ? `${current}\n\n${para}` : para;
        }
    }
    if (current.trim()) chunks.push(current.trim());

    return chunks.map((content, idx) => ({
        pageNumber: idx + 1,
        heading: detectHeading(content, idx + 1),
        content
    }));
};

const buildPagesFromExtraction = (result) => {
    if (Array.isArray(result?.pages) && result.pages.length > 0) {
        const cleanedPages = result.pages
            .map((p, idx) => {
                const content = cleanPageText(p?.text || "");
                const pageNumber = Number(p?.num) || idx + 1;
                if (!content) return null;
                return {
                    pageNumber,
                    heading: detectHeading(content, pageNumber),
                    content
                };
            })
            .filter(Boolean);

        if (cleanedPages.length > 0) {
            return cleanedPages.map((p, idx) => ({
                pageNumber: idx + 1,
                heading: p.heading,
                content: p.content
            }));
        }
    }

    return paginateLongText(result?.text || "");
};

const uploadPdfToCloudinary = (buffer, originalName = "scripture.pdf") => {
    return new Promise((resolve, reject) => {
        const safeName = String(originalName)
            .replace(/[^a-zA-Z0-9._-]/g, "_")
            .slice(0, 80);
        const stream = cloudinary.uploader.upload_stream(
            {
                folder: "divine_bhakti/books",
                resource_type: "raw",
                public_id: `${Date.now()}_${safeName}`
            },
            (error, result) => {
                if (error) return reject(error);
                return resolve(result);
            }
        );
        stream.end(buffer);
    });
};

// Public: List all books (without heavy pages array unless ?includePages=true)
exports.getAllBooks = async (req, res) => {
    try {
        const filter = { isActive: true };
        if (req.query.category && req.query.category !== "all" && VALID_CATEGORIES.includes(req.query.category)) {
            filter.category = req.query.category;
        }
        const query = ScriptureBook.find(filter).sort({ order: 1, createdAt: -1 });
        if (req.query.includePages !== "true") {
            query.select("-pages");
        }
        const books = await query;
        return res.status(200).json({
            success: true,
            count: books.length,
            books
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Public: Get full book with all pages for Flutter book reader
exports.getBookById = async (req, res) => {
    try {
        const book = await ScriptureBook.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ success: false, message: "Book not found" });
        }
        return res.status(200).json({ success: true, book });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Upload PDF and auto-extract readable book pages
exports.uploadPdfAndExtract = async (req, res) => {
    let parser = null;
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Please select a PDF file"
            });
        }

        const isPdf =
            req.file.mimetype === "application/pdf" ||
            String(req.file.originalname || "").toLowerCase().endsWith(".pdf");
        if (!isPdf) {
            return res.status(400).json({
                success: false,
                message: "Only PDF files (.pdf) are allowed"
            });
        }

        parser = new PDFParse({ data: req.file.buffer });
        const result = await parser.getText();
        const pages = buildPagesFromExtraction(result);

        if (pages.length === 0) {
            return res.status(400).json({
                success: false,
                message:
                    "No selectable text could be extracted from this PDF. Please upload a text-based PDF (not a scanned image PDF) or add pages manually."
            });
        }

        let pdfUrl = "";
        try {
            const uploaded = await uploadPdfToCloudinary(req.file.buffer, req.file.originalname);
            pdfUrl = uploaded?.secure_url || "";
        } catch (uploadErr) {
            console.warn("PDF Cloudinary upload skipped:", uploadErr?.message);
        }

        return res.status(200).json({
            success: true,
            message: `Extracted ${pages.length} readable pages from PDF`,
            totalPages: pages.length,
            pdfUrl,
            pages
        });
    } catch (error) {
        console.error("PDF Extract Error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to parse PDF file",
            error: error.message
        });
    } finally {
        if (parser && typeof parser.destroy === "function") {
            try {
                await parser.destroy();
            } catch {
                // ignore cleanup errors
            }
        }
    }
};

// Admin: Create book with pages
exports.createBook = async (req, res) => {
    try {
        const body = req.body || {};
        const title = String(body.title || "").trim();
        const subtitle = String(body.subtitle || "").trim();
        const category = VALID_CATEGORIES.includes(body.category) ? body.category : "gita";
        const icon = String(body.icon || "📖").trim();
        const color = String(body.color || "#E87522").trim();
        const coverImageUrl = String(body.coverImageUrl || "").trim();
        const pdfUrl = String(body.pdfUrl || "").trim();
        const order = Number(body.order) || 0;

        let pages = Array.isArray(body.pages)
            ? body.pages
                  .map((p, idx) => {
                      const content = cleanPageText(p?.content || "");
                      if (!content) return null;
                      return {
                          pageNumber: idx + 1,
                          heading: String(p?.heading || "").trim() || `पृष्ठ ${idx + 1}`,
                          content
                      };
                  })
                  .filter(Boolean)
            : [];

        if (pages.length === 0 && typeof body.rawText === "string" && body.rawText.trim()) {
            pages = paginateLongText(body.rawText);
        }

        if (!title || pages.length === 0) {
            return res.status(400).json({
                success: false,
                message: "title and at least one readable page (from PDF or text) are required"
            });
        }

        const book = await ScriptureBook.create({
            title,
            subtitle,
            category,
            icon,
            color,
            coverImageUrl,
            pdfUrl,
            pages,
            totalPages: pages.length,
            order
        });

        return res.status(201).json({
            success: true,
            message: "Scripture book published successfully",
            book
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Update book metadata or edited pages
exports.updateBook = async (req, res) => {
    try {
        const body = req.body || {};
        const book = await ScriptureBook.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ success: false, message: "Book not found" });
        }

        if (body.title !== undefined && String(body.title).trim()) {
            book.title = String(body.title).trim();
        }
        if (body.subtitle !== undefined) book.subtitle = String(body.subtitle).trim();
        if (body.category && VALID_CATEGORIES.includes(body.category)) {
            book.category = body.category;
        }
        if (body.icon !== undefined) book.icon = String(body.icon).trim() || "📖";
        if (body.color !== undefined) book.color = String(body.color).trim() || "#E87522";
        if (body.coverImageUrl !== undefined) book.coverImageUrl = String(body.coverImageUrl).trim();
        if (body.pdfUrl !== undefined) book.pdfUrl = String(body.pdfUrl).trim();
        if (body.order !== undefined) book.order = Number(body.order) || 0;

        if (Array.isArray(body.pages) && body.pages.length > 0) {
            const cleaned = body.pages
                .map((p, idx) => {
                    const content = cleanPageText(p?.content || "");
                    if (!content) return null;
                    return {
                        pageNumber: idx + 1,
                        heading: String(p?.heading || "").trim() || `पृष्ठ ${idx + 1}`,
                        content
                    };
                })
                .filter(Boolean);
            if (cleaned.length > 0) {
                book.pages = cleaned;
                book.totalPages = cleaned.length;
            }
        }

        await book.save();
        return res.status(200).json({
            success: true,
            message: "Scripture book updated successfully",
            book
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Admin: Delete book
exports.deleteBook = async (req, res) => {
    try {
        const deleted = await ScriptureBook.findByIdAndDelete(req.params.id);
        if (!deleted) {
            return res.status(404).json({ success: false, message: "Book not found" });
        }
        return res.status(200).json({
            success: true,
            message: "Scripture book deleted"
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
