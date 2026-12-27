const { GoogleGenAI } = require("@google/genai");
const AiConfig = require("../models/AiConfig");
const AiReport = require("../models/AiReport");
const AiBriefingCache = require("../models/AiBriefingCache");
const AiUsageLog = require("../models/AiUsageLog");
const AiAdvancedCache = require("../models/AiAdvancedCache");
const ScriptureBook = require("../models/ScriptureBook");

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

const getConfig = async () =>
    AiConfig.findOneAndUpdate(
        { key: "main_ai_config" },
        { $setOnInsert: { key: "main_ai_config" } },
        { new: true, upsert: true, setDefaultsOnInsert: true }
    );

const isUnsafe = (text, blocked = []) => {
    const lower = String(text || "").toLowerCase();
    if (!lower) return false;
    return blocked.some((kw) => {
        const clean = String(kw || "").trim().toLowerCase();
        return clean && lower.includes(clean);
    });
};

const parseJsonLoose = (raw) => {
    const cleaned = String(raw || "")
        .trim()
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/, "")
        .trim();
    return JSON.parse(cleaned);
};

// Deterministic Panchang calculator for a specific YYYY-MM-DD date
const calculateDatePanchang = (isoDate = "") => {
    const todayIst = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).format(new Date());
    const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : todayIst;
    const [y, m, d] = dateKey.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d));
    const dayIdx = dt.getUTCDay();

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
        "04:30 PM - 06:00 PM", "07:30 AM - 09:00 AM", "03:00 PM - 04:30 PM",
        "12:00 PM - 01:30 PM", "01:30 PM - 03:00 PM", "10:30 AM - 12:00 PM", "09:00 AM - 10:30 AM"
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
    const epochDays = Math.floor(dt.getTime() / (24 * 60 * 60 * 1000));
    return {
        dateKey,
        dayName: daysHi[dayIdx],
        tithi: tithis[((epochDays % 30) + 30) % 30],
        nakshatra: nakshatras[((epochDays % 27) + 27) % 27],
        abhijitMuhurat: "11:55 AM - 12:45 PM",
        shubhMuhurat: shubhByDay[dayIdx],
        rahuKaal: rahuByDay[dayIdx]
    };
};

// Shared RAG helper: retrieves relevant pages from Admin-uploaded ScriptureBooks
const retrieveBookPassages = async (query, limit = 4) => {
    const terms = String(query || "")
        .toLowerCase()
        .split(/[\s,।!?;:'"()-]+/)
        .filter((t) => t.length >= 2);
    if (terms.length === 0) return [];

    const books = await ScriptureBook.find({ isActive: { $ne: false } })
        .select("title subtitle category pages")
        .limit(30)
        .lean();

    const hits = [];
    books.forEach((book) => {
        const bookMeta = `${book.title || ""} ${book.subtitle || ""} ${book.category || ""}`.toLowerCase();
        (book.pages || []).forEach((pg, idx) => {
            const heading = String(pg.heading || "").trim();
            const content = String(pg.content || "").trim();
            const hay = `${bookMeta} ${heading} ${content}`.toLowerCase();
            let score = 0;
            terms.forEach((t) => {
                if (hay.includes(t)) {
                    score += (bookMeta.includes(t) || heading.toLowerCase().includes(t)) ? 3 : 1;
                }
            });
            if (score > 0) {
                hits.push({
                    bookId: String(book._id),
                    bookTitle: book.title || "ग्रंथ",
                    category: book.category || "gita",
                    pageNumber: Number(pg.pageNumber) || idx + 1,
                    heading: heading || `पृष्ठ ${idx + 1}`,
                    excerpt: content.slice(0, 320),
                    score
                });
            }
        });
    });

    return hits.sort((a, b) => b.score - a.score).slice(0, limit);
};

// ---------------- 3. REAL RAG SCRIPTURE SEARCH ----------------

exports.ragSearch = async (req, res) => {
    try {
        const cfg = await getConfig();
        const query = String((req.body || {}).query || "").trim().slice(0, 300);
        if (!query) {
            return res.status(400).json({ success: false, message: "query is required" });
        }
        if (isUnsafe(query, cfg.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल धर्मग्रंथ, गीता या भक्ति से जुड़ा प्रश्न पूछें।"
            });
        }

        const citations = await retrieveBookPassages(query, 4);
        let answer = "";
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const contextBlock = citations.length
                    ? citations
                          .map((c, i) => `[${i + 1}] ${c.bookTitle} (पृष्ठ ${c.pageNumber} - ${c.heading}): ${c.excerpt}`)
                          .join("\n")
                    : "कोई अपलोड की गई पुस्तक पृष्ठ सीधे नहीं मिला।";

                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        "आप 'गीता सारथी (RAG)' हैं। नीचे दिए गए सत्यापित ग्रंथ अंशों (citations) के आधार पर सरल, प्रामाणिक हिंदी उत्तर (4-7 पंक्तियाँ) दें। यदि संदर्भ उपलब्ध हों तो [1], [2] की तरह संदर्भ उल्लेख करें और कोई भी मनगढ़ंत श्लोक न बनाएं।",
                    input: `प्रश्न: ${query}\n\nसत्यापित ग्रंथ संदर्भ:\n${contextBlock}`,
                    store: false
                });
                answer = String(interaction?.output_text || "").trim();
                if (answer) source = citations.length ? "gemini-rag" : "gemini";
            } catch (err) {
                console.error("RAG Gemini Error:", err?.message || err);
            }
        }

        if (!answer) {
            answer = citations.length
                ? `📖 आपके प्रश्न से जुड़े ग्रंथ अंश मिले (${citations[0].bookTitle}, पृष्ठ ${citations[0].pageNumber}):\n${citations[0].excerpt}`
                : "🙏 अभी आपके प्रश्न का सटीक पृष्ठ पुस्तकालय में नहीं मिला। कृपया सरल हिंदी शब्दों (जैसे 'कर्म', 'भक्ति', 'शांति', 'धर्म') से खोजें या Admin से और PDF ग्रंथ जोड़ें।";
        }

        return res.status(200).json({
            success: true,
            source,
            query,
            answer,
            citations
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 4. AI BAL SANSKAR STORYTELLER ----------------

exports.kidsStory = async (req, res) => {
    try {
        const cfg = await getConfig();
        const b = req.body || {};
        const childName = String(b.childName || "प्यारे बच्चे").trim().slice(0, 40);
        const ageGroup = String(b.ageGroup || "5-8 वर्ष").trim().slice(0, 20);
        const moral = String(b.moral || "सत्य और ईमानदारी").trim().slice(0, 50);
        const deity = String(b.deity || "बाल कृष्ण").trim().slice(0, 40);

        if (isUnsafe(`${childName} ${moral} ${deity}`, cfg.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया बच्चों के लिए उपयुक्त सकारात्मक विषय चुनें।"
            });
        }

        let story = {
            title: `${childName} और ${deity} की सीख`,
            moral,
            story: `एक बार की बात है, ${childName} नाम का एक जिज्ञासु बच्चा था। एक शाम दादी जी ने उसे ${deity} की प्यारी कहानी सुनाई — जिसमें ${moral} का महत्व बताया गया था। ${childName} ने मन ही मन प्रण लिया कि वह रोज़ सच बोलेगा, बड़ों का सम्मान करेगा और सबकी मदद करेगा। उस रात ${childName} को बहुत मीठी और शांत नींद आई।`,
            lesson: `हमेशा ${moral} के मार्ग पर चलें — ईश्वर सदा अच्छे बच्चों के साथ रहते हैं।`
        };
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        'Return ONLY valid minified JSON with keys: title (short Hindi title), story (soothing 140-200 word Hindi bedtime story incorporating the child name gently), lesson (1 short moral sentence in Hindi). Keep it wholesome, age-appropriate, peaceful, and no markdown fences.',
                    input: `बच्चे का नाम: ${childName}\nउम्र: ${ageGroup}\nदेवता/प्रसंग: ${deity}\nसीख (Moral): ${moral}`,
                    store: false
                });
                const parsed = parseJsonLoose(interaction?.output_text);
                if (parsed && parsed.story) {
                    story = {
                        title: String(parsed.title || story.title).slice(0, 90),
                        moral,
                        story: String(parsed.story).slice(0, 2200),
                        lesson: String(parsed.lesson || story.lesson).slice(0, 220)
                    };
                    source = "gemini";
                }
            } catch (err) {
                console.error("Kids Story Gemini Error:", err?.message || err);
            }
        }

        return res.status(200).json({ success: true, source, story });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 5. AI PUJA & VRAT PLANNER ----------------

exports.pujaPlanner = async (req, res) => {
    try {
        const cfg = await getConfig();
        const b = req.body || {};
        const event = String(b.event || "सत्यनारायण पूजा").trim().slice(0, 80);
        const members = String(b.members || "परिवार (4-5 लोग)").trim().slice(0, 40);

        if (isUnsafe(`${event} ${members}`, cfg.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल शुभ पूजा या व्रत का नाम लिखें।"
            });
        }

        const cacheKey = `puja|${event.toLowerCase()}|${members.toLowerCase()}`;
        const cached = await AiAdvancedCache.findOne({ cacheKey });
        if (cached) {
            return res.status(200).json({
                success: true,
                cached: true,
                source: cached.source,
                plan: cached.payload
            });
        }

        let plan = {
            title: `${event} योजना`,
            duration: "45 - 60 मिनट",
            mantra: "ॐ श्री गणेशाय नमः",
            samagri: ["गंगाजल एवं स्वच्छ कलश", "दीपक, घी व बाती", "धूपबत्ती / अगरबत्ती", "ताज़े पुष्प व माला", "रोली, चावल (अक्षत) व हल्दी", "प्रसाद (पंचामृत / फल / मिठाई)"],
            timeline: [
                "तैयारी: स्नान कर स्वच्छ वस्त्र पहनें और पूजा स्थान साफ करें।",
                "संकल्प: कलश स्थापना व दीप प्रज्वलित कर श्री गणेश जी का स्मरण करें।",
                "मुख्य पाठ: कथा/चालीसा पाठ एवं मंत्र जाप (कम से कम 108 बार)।",
                "समापन: आरती करें और सभी सदस्यों को प्रसाद वितरित करें।"
            ]
        };
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        'Return ONLY valid minified JSON with keys: title (Hindi string), duration (e.g. "45 मिनट"), mantra (short Sanskrit mantra), samagri (array of 8-12 concise Hindi items), timeline (array of 4-6 concise Hindi step-by-step actions). No markdown fences.',
                    input: `पूजा/व्रत: ${event}\nसदस्य: ${members}`,
                    store: false
                });
                const parsed = parseJsonLoose(interaction?.output_text);
                if (parsed && Array.isArray(parsed.samagri) && Array.isArray(parsed.timeline)) {
                    plan = {
                        title: String(parsed.title || event).slice(0, 90),
                        duration: String(parsed.duration || "45 मिनट").slice(0, 40),
                        mantra: String(parsed.mantra || "ॐ श्री गणेशाय नमः").slice(0, 100),
                        samagri: parsed.samagri.map((s) => String(s).slice(0, 80)).slice(0, 14),
                        timeline: parsed.timeline.map((s) => String(s).slice(0, 160)).slice(0, 8)
                    };
                    source = "gemini";
                }
            } catch (err) {
                console.error("Puja Planner Gemini Error:", err?.message || err);
            }
        }

        await AiAdvancedCache.create({
            cacheKey,
            feature: "puja_planner",
            payload: plan,
            source
        }).catch(() => {});

        return res.status(200).json({ success: true, cached: false, source, plan });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 6. AI SWAPNA PHAL (DREAM INTERPRETER) ----------------

exports.dreamInterpreter = async (req, res) => {
    try {
        const cfg = await getConfig();
        const dream = String((req.body || {}).dream || "").trim().slice(0, 500);
        if (!dream) {
            return res.status(400).json({ success: false, message: "dream description is required" });
        }
        if (isUnsafe(dream, cfg.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल सामान्य एवं शालीन स्वप्न विवरण साझा करें।"
            });
        }

        const cacheKey = `dream|${dream.toLowerCase().slice(0, 120)}`;
        const cached = await AiAdvancedCache.findOne({ cacheKey });
        if (cached) {
            return res.status(200).json({
                success: true,
                cached: true,
                source: cached.source,
                result: cached.payload
            });
        }

        let result = {
            meaning: "पारंपरिक मान्यता के अनुसार स्वप्न हमारे मन के भावों और आगामी सकारात्मक बदलावों का संकेत होते हैं। मन शांत रखें और अपने इष्ट देव का स्मरण करें।",
            nature: "सकारात्मक एवं सामान्य",
            remedy: "प्रातः स्नान कर दीपक जलाएं और 11 बार 'ॐ नमः शिवाय' का जाप करें।"
        };
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        'Return ONLY valid minified JSON with keys: meaning (calm, positive, non-superstitious Hindi swapna phal in 3-4 lines), nature (short Hindi tag like "शुभ संकेत" or "सामान्य मनःस्थिति"), remedy (1 simple sattvic Hindi action like lighting a diya or chanting). Never cause fear or superstition. No markdown fences.',
                    input: `स्वप्न: ${dream}`,
                    store: false
                });
                const parsed = parseJsonLoose(interaction?.output_text);
                if (parsed && parsed.meaning) {
                    result = {
                        meaning: String(parsed.meaning).slice(0, 700),
                        nature: String(parsed.nature || "सकारात्मक संकेत").slice(0, 40),
                        remedy: String(parsed.remedy || result.remedy).slice(0, 240)
                    };
                    source = "gemini";
                }
            } catch (err) {
                console.error("Dream Interpreter Gemini Error:", err?.message || err);
            }
        }

        await AiAdvancedCache.create({
            cacheKey,
            feature: "dream",
            payload: result,
            source
        }).catch(() => {});

        return res.status(200).json({ success: true, cached: false, source, result });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 7. AI MUHURAT & SANKALP ADVISOR (DETERMINISTIC PANCHANG) ----------------

exports.muhuratAdvisor = async (req, res) => {
    try {
        const cfg = await getConfig();
        const b = req.body || {};
        const purpose = String(b.purpose || "नया कार्य प्रारंभ").trim().slice(0, 80);
        const dateIso = String(b.date || "").trim();

        if (isUnsafe(purpose, cfg.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल शुभ कार्य का नाम चुनें।"
            });
        }

        const panchang = calculateDatePanchang(dateIso);
        const cacheKey = `muhurat|${panchang.dateKey}|${purpose.toLowerCase()}`;
        const cached = await AiAdvancedCache.findOne({ cacheKey });
        if (cached) {
            return res.status(200).json({
                success: true,
                cached: true,
                source: cached.source,
                panchang,
                advice: cached.payload.advice
            });
        }

        let advice =
            `🙏 ${panchang.dayName} (${panchang.dateKey}) को "${purpose}" के लिए ${panchang.abhijitMuhurat} (अभिजीत) तथा ${panchang.shubhMuhurat} श्रेष्ठ समय हैं। ` +
            `कृपया ${panchang.rahuKaal} (राहुकाल) में प्रारंभ टालें। कार्य शुरू करने से पहले श्री गणेश जी का स्मरण करें।`;
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        "दिए गए सटीक पंचांग डेटा का उपयोग करके 4-5 सरल हिंदी पंक्तियों में शुभ मुहूर्त व संकल्प सलाह लिखें। कोई भी तारीख/समय/तिथि अपनी तरफ से न बदलें।",
                    input:
                        `उद्देश्य=${purpose}, तिथि=${panchang.dateKey}, वार=${panchang.dayName}, ` +
                        `हिंदू तिथि=${panchang.tithi}, नक्षत्र=${panchang.nakshatra}, ` +
                        `शुभ=${panchang.shubhMuhurat}, अभिजीत=${panchang.abhijitMuhurat}, राहुकाल=${panchang.rahuKaal}`,
                    store: false
                });
                const text = String(interaction?.output_text || "").trim();
                if (text) {
                    advice = text;
                    source = "gemini";
                }
            } catch (err) {
                console.error("Muhurat Advisor Gemini Error:", err?.message || err);
            }
        }

        await AiAdvancedCache.create({
            cacheKey,
            feature: "muhurat",
            payload: { advice },
            source
        }).catch(() => {});

        return res.status(200).json({ success: true, cached: false, source, panchang, advice });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 8. AI FESTIVAL & GREETING CARD (FREE, NO PAYWALL) ----------------

exports.festivalCard = async (req, res) => {
    try {
        const cfg = await getConfig();
        const b = req.body || {};
        const festival = String(b.festival || "शुभ दिन").trim().slice(0, 60);
        const userName = String(b.userName || "").trim().slice(0, 40);

        if (isUnsafe(`${festival} ${userName}`, cfg.blockedKeywords)) {
            return res.status(400).json({
                success: false,
                message: "कृपया केवल शुभ त्यौहार या शुभकामना लिखें।"
            });
        }

        let card = {
            heading: `${festival} की हार्दिक शुभकामनाएँ`,
            wish: "ईश्वर आपके जीवन में अपार सुख, शांति, समृद्धि और उत्तम स्वास्थ्य की वर्षा करें।",
            shloka: "सर्वे भवन्तु सुखिनः सर्वे सन्तु निरामयाः।",
            emoji: "🪔",
            fromLine: userName ? `शुभेच्छु: ${userName}` : "Divine Bhakti परिवार की ओर से",
            colors: ["#5C1F0A", "#311036", "#160621"]
        };
        let source = "fallback";

        const ai = getGeminiClient();
        if (ai) {
            try {
                const interaction = await ai.interactions.create({
                    model: AI_MODEL,
                    system_instruction:
                        'Return ONLY valid minified JSON with keys: heading (festive Hindi greeting), wish (warm 2-line Hindi blessing), shloka (1 short auspicious Sanskrit line), emoji (1 sacred emoji), colors (array of 3 rich dark hex colors). No markdown fences.',
                    input: `त्यौहार/अवसर: ${festival}\nभेजने वाले का नाम: ${userName || "भक्त"}`,
                    store: false
                });
                const parsed = parseJsonLoose(interaction?.output_text);
                if (parsed && parsed.wish) {
                    card = {
                        heading: String(parsed.heading || card.heading).slice(0, 80),
                        wish: String(parsed.wish).slice(0, 220),
                        shloka: String(parsed.shloka || card.shloka).slice(0, 120),
                        emoji: String(parsed.emoji || "🪔").slice(0, 6),
                        fromLine: userName ? `शुभेच्छु: ${userName}` : "Divine Bhakti परिवार की ओर से",
                        colors:
                            Array.isArray(parsed.colors) && parsed.colors.length === 3
                                ? parsed.colors.map((c) => String(c))
                                : card.colors
                    };
                    source = "gemini";
                }
            } catch (err) {
                console.error("Festival Card Gemini Error:", err?.message || err);
            }
        }

        return res.status(200).json({ success: true, source, card });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// ---------------- 10. ADMIN AI INSIGHTS & CACHE CONTROL ----------------

exports.getAiStats = async (req, res) => {
    try {
        const [
            openReports,
            totalReports,
            briefingCacheCount,
            advancedCacheCount,
            studioLogsCount,
            booksCount
        ] = await Promise.all([
            AiReport.countDocuments({ status: "open" }),
            AiReport.countDocuments(),
            AiBriefingCache.countDocuments(),
            AiAdvancedCache.countDocuments(),
            AiUsageLog.countDocuments(),
            ScriptureBook.countDocuments()
        ]);

        const byFeature = await AiAdvancedCache.aggregate([
            { $group: { _id: "$feature", count: { $sum: 1 } } }
        ]);

        return res.status(200).json({
            success: true,
            stats: {
                openReports,
                totalReports,
                briefingCacheCount,
                advancedCacheCount,
                studioLogsCount,
                booksCount,
                byFeature
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

exports.clearAiCache = async (req, res) => {
    try {
        const [bRes, aRes] = await Promise.all([
            AiBriefingCache.deleteMany({}),
            AiAdvancedCache.deleteMany({})
        ]);
        return res.status(200).json({
            success: true,
            message: `Cache cleared (${bRes.deletedCount + aRes.deletedCount} entries removed)`
        });
    } catch (error) {
        return res.status(500).json({ success: false, message: error.message });
    }
};

// Export RAG helper so aiController.js can reuse it cleanly
exports.retrieveBookPassages = retrieveBookPassages;
