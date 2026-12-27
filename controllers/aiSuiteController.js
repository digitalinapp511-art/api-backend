const { GoogleGenAI } = require("@google/genai");
const AiConfig = require("../models/AiConfig");
const AiReport = require("../models/AiReport");
const AiBriefingCache = require("../models/AiBriefingCache");
const AiUsageLog = require("../models/AiUsageLog");
const Bhajan = require("../models/Bhajan");
const Ringtone = require("../models/Ringtone");
const Mantra = require("../models/Mantra");

const AI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

let cachedClient = null;
let cachedKey = null;

const getGeminiClient = () => {
    const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
    if (!apiKey) return null;
    if (!cachedClient || cachedKey !== apiKey) {
        cachedClient = new GoogleGenAI({ apiKey });
        cachedKey = apiKey;
    }
    return cachedClient;
};

const getOrCreateConfig = async () => {
    return AiConfig.findOneAndUpdate(
        { key: "main_ai_config" },
        { $setOnInsert: { key: "main_ai_config" } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );
};

const isUnsafePrompt = (text, blockedKeywords = []) => {
    const lower = String(text || "").toLowerCase();
    if (!lower) return false;
    return blockedKeywords.some((kw) => {
        const clean = String(kw || "").trim().toLowerCase();
        return clean && lower.includes(clean);
    });
};

const getTodayIstKey = () =>
    new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());

// Deterministic Panchang snapshot (never let Gemini invent dates/tithi/muhurats!)
const buildDeterministicPanchang = () => {
    const now = new Date();
    const istDateStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(now);
    const [y, m, d] = istDateStr.split("-").map(Number);
    const dateObj = new Date(Date.UTC(y, m - 1, d));
    const dayIdx = dateObj.getUTCDay(); // 0=Sun..6=Sat

    const daysHi = ["रविवार", "सोमवार", "मंगलवार", "बुधवार", "गुरुवार", "शुक्रवार", "शनिवार"];
    const tithis = [
        "शुक्ल प्रतिपदा", "शुक्ल द्वितीया", "शुक्ल तृतीया", "शुक्ल चतुर्थी", "शुक्ल पंचमी",
        "शुक्ल षष्ठी", "शुक्ल सप्तमी", "शुक्ल अष्टमी", "शुक्ल नवमी", "शुक्ल दशमी",
        "शुक्ल एकादशी", "शुक्ल द्वादशी", "शुक्ल त्रयोदशी", "शुक्ल चतुर्दशी", "पूर्णिमा",
        "कृष्ण प्रतिपदा", "कृष्ण द्वितीया", "कृष्ण तृतीया", "कृष्ण चतुर्थी", "कृष्ण पंचमी",
        "कृष्ण षष्ठी", "कृष्ण सप्तमी", "कृष्ण अष्टमी", "कृष्ण नवमी", "कृष्ण दशमी",
        "कृष्ण एकादशी", "कृष्ण द्वादशी", "कृष्ण त्रयोदशी", "कृष्ण चतुर्दशी", "अमावस्या"
    ];
    const nakshatras = [
        "अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य",
        "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी", "हस्त", "चित्रा", "स्वाती",
        "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण",
        "धनिष्ठा", "शतभिषा", "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"
    ];
    const rahuByDay = [
        "04:30 PM - 06:00 PM",
        "07:30 AM - 09:00 AM",
        "03:00 PM - 04:30 PM",
        "12:00 PM - 01:30 PM",
        "01:30 PM - 03:00 PM",
        "10:30 AM - 12:00 PM",
        "09:00 AM - 10:30 AM"
    ];
    const shubhByDay = [
        "09:00 AM - 10:30 AM (लाभ), 11:55 AM - 12:45 PM (अभिजीत)",
        "06:00 AM - 07:30 AM (अमृत), 11:55 AM - 12:45 PM (अभिजीत)",
        "10:30 AM - 12:00 PM (लाभ), 11:55 AM - 12:45 PM (अभिजीत)",
        "06:00 AM - 07:30 AM (लाभ), 07:30 AM - 09:00 AM (अमृत)",
        "06:00 AM - 07:30 AM (शुभ), 11:55 AM - 12:45 PM (अभिजीत)",
        "07:30 AM - 09:00 AM (लाभ), 09:00 AM - 10:30 AM (अमृत)",
        "07:30 AM - 09:00 AM (शुभ), 11:55 AM - 12:45 PM (अभिजीत)"
    ];
    const deityByDay = [
        "सूर्य देव", "भगवान शिव", "श्री हनुमान जी", "श्री गणेश जी",
        "श्री विष्णु जी", "माँ लक्ष्मी / दुर्गा", "शनि देव / हनुमान जी"
    ];

    const epochDays = Math.floor(dateObj.getTime() / (24 * 60 * 60 * 1000));
    return {
        dateKey: istDateStr,
        dayName: daysHi[dayIdx],
        tithi: tithis[((epochDays % 30) + 30) % 30],
        nakshatra: nakshatras[((epochDays % 27) + 27) % 27],
        shubhMuhurat: shubhByDay[dayIdx],
        rahuKaal: rahuByDay[dayIdx],
        rulingDeity: deityByDay[dayIdx]
    };
};

// ---------------- PUBLIC / ADMIN CONFIG ----------------

exports.getAiConfig = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        return res.status(200).json({ success: true, config });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateAiConfig = async (req, res) => {
    try {
        const b = req.body || {};
        const updates = {};
        const boolFields = [
            "voiceJaapEnabled",
            "pronunciationCoachEnabled",
            "morningBriefingEnabled",
            "aiStudioEnabled",
            "moodSearchEnabled",
            "shlokaScannerEnabled"
        ];
        boolFields.forEach((f) => {
            if (typeof b[f] === "boolean") updates[f] = b[f];
        });
        if (b.dailyStudioFreeLimit !== undefined) {
            updates.dailyStudioFreeLimit = Math.max(0, Math.min(50, Number(b.dailyStudioFreeLimit) || 0));
        }
        if (typeof b.bhaktiPlusLabel === "string" && b.bhaktiPlusLabel.trim()) {
            updates.bhaktiPlusLabel = b.bhaktiPlusLabel.trim().slice(0, 140);
        }
        if (Array.isArray(b.blockedKeywords)) {
            updates.blockedKeywords = b.blockedKeywords
                .map((w) => String(w || "").trim().toLowerCase())
                .filter(Boolean)
                .slice(0, 80);
        }

        const config = await AiConfig.findOneAndUpdate(
            { key: "main_ai_config" },
            { $set: updates, $setOnInsert: { key: "main_ai_config" } },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );
        return res.status(200).json({
            success: true,
            message: "AI controls & safety settings updated!",
            config
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- AI REPORT / FLAG (GOOGLE PLAY POLICY) ----------------

exports.submitAiReport = async (req, res) => {
    try {
        const b = req.body || {};
        const report = await AiReport.create({
            module: String(b.module || "other").trim(),
            reason: String(b.reason || "inaccurate").trim(),
            prompt: String(b.prompt || "").slice(0, 1000),
            output: String(b.output || "").slice(0, 2500),
            details: String(b.details || "").slice(0, 800),
            userId: String(req.user?._id || b.userId || "").slice(0, 100),
            status: "open"
        });
        return res.status(201).json({
            success: true,
            message: "धन्यवाद! आपकी रिपोर्ट दर्ज कर ली गई है और हमारी टीम इसे शीघ्र जांच करेगी।",
            reportId: report._id
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.listAiReports = async (req, res) => {
    try {
        const status = String(req.query.status || "all").trim();
        const filter = status && status !== "all" ? { status } : {};
        const reports = await AiReport.find(filter).sort({ createdAt: -1 }).limit(100);
        const counts = {
            open: await AiReport.countDocuments({ status: "open" }),
            reviewed: await AiReport.countDocuments({ status: "reviewed" }),
            dismissed: await AiReport.countDocuments({ status: "dismissed" })
        };
        return res.status(200).json({ success: true, counts, reports });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.updateAiReport = async (req, res) => {
    try {
        const b = req.body || {};
        const updates = {};
        if (["open", "reviewed", "dismissed"].includes(b.status)) {
            updates.status = b.status;
        }
        if (typeof b.adminNote === "string") {
            updates.adminNote = b.adminNote.trim().slice(0, 600);
        }
        const report = await AiReport.findByIdAndUpdate(
            req.params.id,
            { $set: updates },
            { new: true }
        );
        if (!report) {
            return res.status(404).json({ success: false, message: "Report not found" });
        }
        return res.status(200).json({ success: true, report });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 2. MANTRA PRONUNCIATION COACH ----------------

exports.pronunciationCoach = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        if (!config.pronunciationCoachEnabled) {
            return res.status(403).json({
                success: false,
                message: "Pronunciation Coach is temporarily paused by admin."
            });
        }
        const b = req.body || {};
        const targetMantra = String(b.targetMantra || "").trim();
        const spokenText = String(b.spokenText || "").trim();

        if (!targetMantra || !spokenText) {
            return res.status(400).json({
                success: false,
                message: "targetMantra and spokenText are required"
            });
        }
        if (isUnsafePrompt(`${targetMantra} ${spokenText}`, config.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल शुद्ध मंत्र या श्लोक का ही अभ्यास करें।"
            });
        }

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        "आप एक सौम्य, धैर्यवान संस्कृत मंत्र उच्चारण गुरु हैं। मूल मंत्र और यूज़र द्वारा बोले गए पाठ की तुलना करके 4-6 सरल हिंदी पंक्तियों में बताएं: (1) उच्चारण कितना सटीक रहा, (2) किन शब्दों में सुधार करें, और (3) धीरे-धीरे सही उच्चारण कैसे बोलें। हमेशा सकारात्मक और प्रोत्साहित करने वाला स्वर रखें।",
                    input: `मूल मंत्र: ${targetMantra}\nयूज़र का बोला हुआ पाठ: ${spokenText}`,
                    store: false
                });
                const feedback = String(interaction?.output_text || "").trim();
                if (feedback) {
                    return res.status(200).json({
                        success: true,
                        source: "gemini",
                        feedback
                    });
                }
            } catch (err) {
                console.error("Pronunciation Coach Gemini Error:", err?.message || err);
            }
        }

        return res.status(200).json({
            success: true,
            source: "fallback",
            feedback:
                "🙏 बहुत अच्छा प्रयास! मंत्र के प्रत्येक शब्द को धीमी गति से, स्पष्ट श्वास के साथ बोलें। संयुक्त अक्षरों (जैसे 'त्र्यंबकम्', 'भर्गो') पर हल्का ठहराव देकर अभ्यास करें — सुनें बटन से पहले सही उच्चारण दोहराएं।"
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 3. MORNING PERSONALIZED BRIEFING (CACHED) ----------------

exports.morningBriefing = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        if (!config.morningBriefingEnabled) {
            return res.status(403).json({
                success: false,
                message: "Morning Briefing is temporarily paused by admin."
            });
        }
        const b = req.body || {};
        const rashi = String(b.rashi || "मेष").trim().slice(0, 40);
        const ishtaDevta = String(b.ishtaDevta || "श्री राम").trim().slice(0, 50);

        const panchang = buildDeterministicPanchang();
        const cacheKey = `${panchang.dateKey}|${rashi}|${ishtaDevta}`;

        const cached = await AiBriefingCache.findOne({ cacheKey });
        if (cached) {
            return res.status(200).json({
                success: true,
                cached: true,
                source: cached.source,
                panchang: cached.panchangSnapshot,
                briefing: cached.briefingText,
                recommendedChalisa: cached.recommendedChalisa,
                recommendedMantra: cached.recommendedMantra,
                shlokaText: cached.shlokaText
            });
        }

        const recommendedChalisa =
            panchang.dayName === "मंगलवार" || panchang.dayName === "शनिवार"
                ? "श्री हनुमान चालीसा"
                : panchang.dayName === "सोमवार"
                    ? "श्री शिव चालीसा"
                    : panchang.dayName === "शुक्रवार"
                        ? "श्री दुर्गा चालीसा"
                        : "श्री गणेश / इष्ट देव चालीसा";

        const recommendedMantra =
            panchang.dayName === "सोमवार"
                ? "ॐ नमः शिवाय"
                : panchang.dayName === "मंगलवार"
                    ? "ॐ हं हनुमते नमः"
                    : panchang.dayName === "बुधवार"
                        ? "ॐ गं गणपतये नमः"
                        : "श्री राम जय राम जय जय राम";

        const shlokaText = "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। (गीता 2.47)";

        let briefingText =
            `🙏 सुप्रभात! आज ${panchang.dayName}, ${panchang.tithi} एवं ${panchang.nakshatra} नक्षत्र है। ` +
            `${rashi} राशि के जातकों और ${ishtaDevta} के भक्तों के लिए आज शुभ मुहूर्त ${panchang.shubhMuhurat} रहेगा, ` +
            `और नए महत्वपूर्ण कार्य ${panchang.rahuKaal} (राहुकाल) में टालना उचित होगा। ` +
            `आज ${recommendedChalisa} का पाठ तथा 108 बार "${recommendedMantra}" जाप मन को शांति व सकारात्मक ऊर्जा देगा। ` +
            `आज का गीता संदेश: "${shlokaText}" — वर्तमान कर्म निष्काम भाव से करें, दिन मंगलमय हो!`;
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        "आप एक शांत, विनम्र सनातन मार्गदर्शक हैं। दिए गए सटीक पंचांग डेटा का उपयोग करके केवल 30 सेकंड में पढ़ने लायक (5-7 सरल हिंदी पंक्तियाँ) 'आज की पूजा व दिनचर्या' ब्रीफिंग लिखें। तारीख, तिथि, नक्षत्र, शुभ मुहूर्त या राहुकाल अपनी तरफ से कभी न बदलें — केवल वही उपयोग करें जो नीचे दिया गया है।",
                    input:
                        `पंचांग डेटा (सटीक): दिन=${panchang.dayName}, तिथि=${panchang.tithi}, नक्षत्र=${panchang.nakshatra}, ` +
                        `शुभ मुहूर्त=${panchang.shubhMuhurat}, राहुकाल=${panchang.rahuKaal}, वार के देवता=${panchang.rulingDeity}\n` +
                        `यूज़र विवरण: राशि=${rashi}, इष्ट देव=${ishtaDevta}, अनुशंसित चालीसा=${recommendedChalisa}, मंत्र=${recommendedMantra}`,
                    store: false
                });
                const generated = String(interaction?.output_text || "").trim();
                if (generated) {
                    briefingText = generated;
                    source = "gemini";
                }
            } catch (err) {
                console.error("Morning Briefing Gemini Error:", err?.message || err);
            }
        }

        await AiBriefingCache.create({
            cacheKey,
            dateKey: panchang.dateKey,
            rashi,
            ishtaDevta,
            panchangSnapshot: panchang,
            briefingText,
            recommendedChalisa,
            recommendedMantra,
            shlokaText,
            source
        }).catch(() => {});

        return res.status(200).json({
            success: true,
            cached: false,
            source,
            panchang,
            briefing: briefingText,
            recommendedChalisa,
            recommendedMantra,
            shlokaText
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 4. AI STATUS & WALLPAPER STUDIO (QUOTA + BHAKTI PLUS) ----------------

exports.studioGenerate = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        if (!config.aiStudioEnabled) {
            return res.status(403).json({
                success: false,
                message: "AI Status Studio is temporarily paused by admin."
            });
        }

        const b = req.body || {};
        const prompt = String(b.prompt || "").trim().slice(0, 300);
        const deity = String(b.deity || "श्री राम").trim().slice(0, 40);
        const occasion = String(b.occasion || "शुभ दिन").trim().slice(0, 40);
        const userName = String(b.userName || "").trim().slice(0, 40);
        const actorId = String(req.user?._id || b.deviceId || req.ip || "guest").slice(0, 80);

        if (isUnsafePrompt(`${prompt} ${deity} ${occasion} ${userName}`, config.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल शुद्ध और सकारात्मक भक्ति भाव वाला प्रॉम्प्ट लिखें।"
            });
        }

        const dateKey = getTodayIstKey();
        const dailyLimit = Math.max(0, Number(config.dailyStudioFreeLimit ?? 1));
        const usageKey = `${dateKey}:${actorId}:ai_studio`;

        const existingUsage = await AiUsageLog.findOne({ usageKey });
        const usedToday = existingUsage?.count || 0;

        if (dailyLimit > 0 && usedToday >= dailyLimit) {
            return res.status(429).json({
                success: false,
                upgradeRequired: true,
                dailyLimit,
                usedToday,
                remainingToday: 0,
                bhaktiPlusLabel: config.bhaktiPlusLabel,
                message: `आज का ${dailyLimit} फ्री AI कार्ड पूरा हो गया है! कल फिर बनाएं या ${config.bhaktiPlusLabel} चुनें।`
            });
        }

        let card = {
            heading: occasion,
            subtitle: userName ? `${userName} की ओर से 🙏` : "Divine Bhakti की शुभकामनाएँ",
            quote: "ईश्वर की असीम कृपा आप पर और आपके परिवार पर सदा बनी रहे।",
            mantra: "ॐ नमो भगवते वासुदेवाय",
            emoji: "🪔",
            colors: ["#4A1D6B", "#260E3B", "#140620"]
        };
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        'Return ONLY valid minified JSON with keys: heading (short Hindi greeting like शुभ मंगलवार), quote (1 inspiring Hindi devotional blessing, max 120 chars), mantra (short Sanskrit mantra), emoji (1 sacred emoji), colors (array of 3 dark royal hex colors like ["#5C1F0A","#2E0C18","#14061E"]). No markdown fences.',
                    input: `देवता: ${deity}\nअवसर: ${occasion}\nनाम: ${userName || "भक्त"}\nयूज़र प्रॉम्प्ट: ${prompt || "शांति और सकारात्मक ऊर्जा"}`,
                    store: false
                });
                let raw = String(interaction?.output_text || "").trim();
                raw = raw.replace(/^```json\s*/i, "").replace(/```$/, "").trim();
                const parsed = JSON.parse(raw);
                if (parsed && parsed.quote) {
                    card = {
                        heading: String(parsed.heading || occasion).slice(0, 60),
                        subtitle: userName ? `${userName} की ओर से 🙏` : "Divine Bhakti की शुभकामनाएँ",
                        quote: String(parsed.quote).slice(0, 200),
                        mantra: String(parsed.mantra || "ॐ नमः शिवाय").slice(0, 80),
                        emoji: String(parsed.emoji || "🪔").slice(0, 6),
                        colors:
                            Array.isArray(parsed.colors) && parsed.colors.length === 3
                                ? parsed.colors.map((c) => String(c))
                                : card.colors
                    };
                    source = "gemini";
                }
            } catch (err) {
                console.error("AI Studio Gemini Error:", err?.message || err);
            }
        }

        const updatedUsage = await AiUsageLog.findOneAndUpdate(
            { usageKey },
            {
                $inc: { count: 1 },
                $setOnInsert: { dateKey, actorId, feature: "ai_studio" }
            },
            { new: true, upsert: true, setDefaultsOnInsert: true }
        );

        return res.status(200).json({
            success: true,
            source,
            card,
            dailyLimit,
            usedToday: updatedUsage.count,
            remainingToday: Math.max(0, dailyLimit - updatedUsage.count),
            bhaktiPlusLabel: config.bhaktiPlusLabel
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 5. SEMANTIC MOOD SEARCH ("भाव के अनुसार भक्ति") ----------------

const MOOD_KEYWORDS = {
    calm: ["शांत", "ध्यान", "meditation", "peace", "calm", "flute", "बाँसुरी", "धुन", "सुकून", "sleep", "नींद", "रात", "relax", "om", "ॐ"],
    energetic: ["तेज़", "ऊर्जा", "सफर", "travel", "fast", "dj", "chalisa", "चालीसा", "तांडव", "tandav", "शक्ति", "जोश", "workout"],
    morning: ["सुबह", "प्रातः", "morning", "suprabhat", "गायत्री", "gayatri", "सूर्य", "surya", "mantra", "मंत्र"],
    evening: ["शाम", "संध्या", "evening", "aarti", "आरती", "दीपक", "prayer"],
    hanuman: ["हनुमान", "बजरंग", "hanuman", "bajrang", "संकट"],
    shiva: ["शिव", "महादेव", "भोले", "shiva", "mahadev", "rudra"],
    krishna: ["कृष्ण", "कान्हा", "राधे", "krishna", "radhe", "flute"],
    ram: ["राम", "सीता", "ram", "ayodhya"],
    durga: ["दुर्गा", "माता", "लक्ष्मी", "माँ", "durga", "mata", "devi", "lakshmi"]
};

exports.moodSearch = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        if (!config.moodSearchEnabled) {
            return res.status(403).json({
                success: false,
                message: "Mood Search is temporarily paused by admin."
            });
        }
        const query = String((req.body || {}).query || req.query.q || "").trim();
        if (!query) {
            return res.status(400).json({ success: false, message: "query is required" });
        }
        if (isUnsafePrompt(query, config.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल भक्ति भाव या भजन/मंत्र से जुड़ी खोज लिखें।"
            });
        }

        const lower = query.toLowerCase();
        const expandedTerms = new Set(
            lower.split(/[\s,।!?]+/).filter((t) => t.length >= 2)
        );
        let detectedMood = "सद्भाव व शांति";

        Object.entries(MOOD_KEYWORDS).forEach(([mood, words]) => {
            if (words.some((w) => lower.includes(w.toLowerCase()))) {
                words.forEach((w) => expandedTerms.add(w.toLowerCase()));
                if (mood === "calm") detectedMood = "शांति एवं ध्यान";
                if (mood === "energetic") detectedMood = "ऊर्जावान एवं उत्साह";
                if (mood === "morning") detectedMood = "प्रातःकालीन साधना";
                if (mood === "evening") detectedMood = "संध्या आरती व विश्राम";
            }
        });

        const [bhajans, ringtones, mantras] = await Promise.all([
            Bhajan.find().limit(50).lean(),
            Ringtone.find().limit(50).lean(),
            Mantra.find().limit(50).lean()
        ]);

        const scoreItem = (item, kind) => {
            const hay = `${item.title || ""} ${item.name || ""} ${item.category || ""} ${item.deity || ""} ${item.description || ""} ${item.lyrics || ""} ${item.sanskritText || ""}`.toLowerCase();
            const audioUrl =
                (item.audio && typeof item.audio === "object" ? item.audio.url : "") ||
                item.songUrl ||
                item.audioUrl ||
                item.url ||
                item.fileUrl ||
                "";
            const imageUrl =
                (item.image && typeof item.image === "object" ? item.image.url : "") ||
                item.imageUrl ||
                item.thumbnail ||
                item.coverUrl ||
                "";
            let score = 0;
            expandedTerms.forEach((term) => {
                if (hay.includes(term)) score += 2;
            });
            if (audioUrl) score += 1.5;
            if (score === 0 && kind === "bhajan") score = 0.5;
            return {
                id: String(item._id),
                kind,
                title: item.title || item.name || "भक्ति धुन",
                subtitle: item.artist || item.category || item.deity || (kind === "ringtone" ? "Ringtone" : kind === "mantra" ? "Mantra" : "Bhajan"),
                audioUrl,
                imageUrl,
                score
            };
        };

        const all = [
            ...bhajans.map((b) => scoreItem(b, "bhajan")),
            ...ringtones.map((r) => scoreItem(r, "ringtone")),
            ...mantras.map((m) => scoreItem(m, "mantra"))
        ]
            .sort((a, b) => b.score - a.score)
            .slice(0, 12);

        return res.status(200).json({
            success: true,
            detectedMood,
            query,
            count: all.length,
            results: all
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 6. AI SHLOKA SCANNER (TEXT OR MULTIMODAL IMAGE) ----------------

exports.shlokaExplain = async (req, res) => {
    try {
        const config = await getOrCreateConfig();
        if (!config.shlokaScannerEnabled) {
            return res.status(403).json({
                success: false,
                message: "Shloka Scanner is temporarily paused by admin."
            });
        }
        const b = req.body || {};
        const text = String(b.text || "").trim().slice(0, 1500);
        const imageBase64 = String(b.imageBase64 || "").trim();
        const mimeType = String(b.mimeType || "image/jpeg").trim();

        if (!text && !imageBase64) {
            return res.status(400).json({
                success: false,
                message: "Please provide shloka text or photo"
            });
        }
        if (text && isUnsafePrompt(text, config.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल शुद्ध संस्कृत श्लोक या मंत्र ही स्कैन/पेस्ट करें।"
            });
        }

        const ai = getGeminiClient();
        if (ai) {
            try {
                const instruction =
                    "आप एक संस्कृत विद्वान हैं। दिए गए फोटो या पाठ से संस्कृत श्लोक/मंत्र पहचानकर सरल हिंदी में बताएं:\n1. शुद्ध संस्कृत श्लोक\n2. सरल उच्चारण (बोलने का तरीका)\n3. शुद्ध हिंदी अर्थ व जीवन की सीख\nसंक्षिप्त और स्पष्ट रखें।";

                const input = imageBase64
                    ? [
                          {
                              type: "text",
                              text: text || "इस फोटो में लिखे संस्कृत श्लोक या मंत्र को पढ़कर शुद्ध अर्थ और उच्चारण बताएं।"
                          },
                          {
                              type: "image",
                              data: imageBase64,
                              mime_type: mimeType
                          }
                      ]
                    : text;

                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction: instruction,
                    input,
                    store: false
                });
                const explanation = String(interaction?.output_text || "").trim();
                if (explanation) {
                    return res.status(200).json({
                        success: true,
                        source: "gemini",
                        explanation
                    });
                }
            } catch (err) {
                console.error("Shloka Scanner Gemini Error:", err?.message || err);
            }
        }

        return res.status(200).json({
            success: true,
            source: "fallback",
            explanation:
                "📖 श्लोक पाठ:\n" +
                (text || "(फोटो विश्लेषण अभी उपलब्ध नहीं है)") +
                "\n\n💡 उच्चारण व अर्थ सुझाव:\nअभी लाइव AI स्कैनर से संपर्क नहीं हो पाया। कृपया कुछ क्षण बाद पुनः प्रयास करें या स्पष्ट रूप से श्लोक का टेक्स्ट पेस्ट करें।"
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};
