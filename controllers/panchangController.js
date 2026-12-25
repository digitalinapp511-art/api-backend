const DAY_CHOGHADIYA = [
    { slot: "06:00 - 07:30 AM", name: "अमृत (सर्वोत्तम)", type: "good" },
    { slot: "07:30 - 09:00 AM", name: "काल (अशुभ)", type: "bad" },
    { slot: "09:00 - 10:30 AM", name: "शुभ (उत्तम)", type: "good" },
    { slot: "10:30 - 12:00 PM", name: "रोग (अशुभ)", type: "bad" },
    { slot: "12:00 - 01:30 PM", name: "उद्वेग (सामान्य)", type: "mid" },
    { slot: "01:30 - 03:00 PM", name: "चर (शुभ यात्रा)", type: "good" },
    { slot: "03:00 - 04:30 PM", name: "लाभ (अति शुभ)", type: "good" },
    { slot: "04:30 - 06:00 PM", name: "अमृत (सर्वोत्तम)", type: "good" }
];

const SHUBH_MUHURATS = [
    { category: "विवाह मुहूर्त", dates: ["28 दिस", "19 जन", "24 जन", "03 फर"] },
    { category: "गृह प्रवेश", dates: ["26 दिस", "15 जन", "29 जन", "08 फर"] },
    { category: "वाहन खरीद", dates: ["25 दिस", "02 जन", "14 जन", "22 जन"] },
    { category: "नामकरण संस्कार", dates: ["27 दिस", "09 जन", "18 जन", "26 जन"] },
    { category: "नया व्यापार / दुकान", dates: ["30 दिस", "11 जन", "20 जन", "01 फर"] }
];

const RASHIS = [
    { rashi: "मेष (Aries)", planet: "मंगल", color: "लाल / केसरिया", number: 9, day: "मंगलवार", mantra: "ॐ अं अंगारकाय नमः" },
    { rashi: "वृषभ (Taurus)", planet: "शुक्र", color: "सफेद / हल्का गुलाबी", number: 6, day: "शुक्रवार", mantra: "ॐ शुं शुक्राय नमः" },
    { rashi: "मिथुन (Gemini)", planet: "बुध", color: "हरा", number: 5, day: "बुधवार", mantra: "ॐ बुं बुधाय नमः" },
    { rashi: "कर्क (Cancer)", planet: "चंद्रमा", color: "सफेद / क्रीम", number: 2, day: "सोमवार", mantra: "ॐ सों सोमाय नमः" },
    { rashi: "सिंह (Leo)", planet: "सूर्य", color: "सुनहरा / नारंगी", number: 1, day: "रविवार", mantra: "ॐ घृणि सूर्याय नमः" },
    { rashi: "कन्या (Virgo)", planet: "बुध", color: "हरा / हल्का नीला", number: 5, day: "बुधवार", mantra: "ॐ बुं बुधाय नमः" },
    { rashi: "तुला (Libra)", planet: "शुक्र", color: "चमकदार सफेद", number: 6, day: "शुक्रवार", mantra: "ॐ शुं शुक्राय नमः" },
    { rashi: "वृश्चिक (Scorpio)", planet: "मंगल", color: "गहरा लाल", number: 9, day: "मंगलवार", mantra: "ॐ हं हनुमते नमः" },
    { rashi: "धनु (Sagittarius)", planet: "बृहस्पति", color: "पीला", number: 3, day: "गुरुवार", mantra: "ॐ बृं बृहस्पतये नमः" },
    { rashi: "मकर (Capricorn)", planet: "शनि", color: "गहरा नीला", number: 8, day: "शनिवार", mantra: "ॐ शं शनैश्चराय नमः" },
    { rashi: "कुंभ (Aquarius)", planet: "शनि", color: "आसमानी / बैंगनी", number: 8, day: "शनिवार", mantra: "ॐ शं शनैश्चराय नमः" },
    { rashi: "मीन (Pisces)", planet: "बृहस्पति", color: "पीला / सुनहरा", number: 3, day: "गुरुवार", mantra: "ॐ नमो भगवते वासुदेवाय" }
];

exports.getChoghadiya = (req, res) => {
    const city = req.query.city || "दिल्ली";
    const now = new Date();
    const istHour = (now.getUTCHours() + 5 + (now.getUTCMinutes() + 30 >= 60 ? 1 : 0)) % 24;
    const activeSlotIndex = Math.max(0, Math.min(DAY_CHOGHADIYA.length - 1, Math.floor(((istHour - 6) * 2) / 3)));

    return res.status(200).json({
        success: true,
        city,
        date: now.toISOString().slice(0, 10),
        activeSlotIndex,
        slots: DAY_CHOGHADIYA.map((slot, index) => ({
            ...slot,
            isActive: index === activeSlotIndex
        }))
    });
};

exports.getShubhMuhurats = (req, res) => {
    return res.status(200).json({
        success: true,
        muhurats: SHUBH_MUHURATS
    });
};

exports.calculateKundli = (req, res) => {
    const { name = "भक्त", dob } = req.body || {};
    if (!dob) {
        return res.status(400).json({
            success: false,
            message: "dob (YYYY-MM-DD) is required"
        });
    }

    const parsed = new Date(dob);
    if (Number.isNaN(parsed.getTime())) {
        return res.status(400).json({
            success: false,
            message: "Invalid dob format. Use YYYY-MM-DD"
        });
    }

    const month = parsed.getUTCMonth() + 1;
    const day = parsed.getUTCDate();
    const rashiIndex = (month + (day >= 20 ? 0 : 11)) % 12;

    return res.status(200).json({
        success: true,
        name: String(name).trim() || "भक्त",
        dob,
        kundli: RASHIS[rashiIndex]
    });
};
