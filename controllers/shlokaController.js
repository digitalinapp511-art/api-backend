const Mantra = require("../models/Mantra");

const DEFAULT_SHLOKAS = [
    {
        _id: "gita_2_47",
        title: "भगवद्गीता 2.47",
        sanskrit: "कर्मण्येवाधिकारस्ते मा फलेषु कदाचन। मा कर्मफलहेतुर्भूर्मस्ते सङ्गोऽस्त्वकर्मणि॥",
        meaning: "तेरा कर्म करने में ही अधिकार है, उसके फलों में कभी नहीं।",
        chapter: 2,
        verse: 47
    },
    {
        _id: "gita_4_7",
        title: "भगवद्गीता 4.7",
        sanskrit: "यदा यदा हि धर्मस्य ग्लानिर्भवति भारत। अभ्युत्थानमधर्मस्य तदात्मानं सृजाम्यहम्॥",
        meaning: "जब-जब धर्म की हानि और अधर्म बढ़ता है, तब-तब मैं अवतार लेता हूँ।",
        chapter: 4,
        verse: 7
    },
    {
        _id: "gita_9_22",
        title: "भगवद्गीता 9.22",
        sanskrit: "अनन्याश्चिन्तयन्तो मां ये जनाः पर्युपासते। तेषां नित्याभियुक्तानां योगक्षेमं वहाम्यहम्॥",
        meaning: "अनन्य भाव से मेरा चिंतन करने वालों का योगक्षेम मैं स्वयं वहन करता हूँ।",
        chapter: 9,
        verse: 22
    },
    {
        _id: "gita_18_66",
        title: "भगवद्गीता 18.66",
        sanskrit: "सर्वधर्मान्परित्यज्य मामेकं शरणं व्रज। अहं त्वां सर्वपापेभ्यो मोक्षयिष्यामि मा शुचः॥",
        meaning: "सब धर्मों को छोड़कर केवल मेरी शरण में आ जाओ, मैं तुम्हें मुक्त कर दूँगा।",
        chapter: 18,
        verse: 66
    }
];

exports.getShlokas = async (req, res) => {
    try {
        const mantras = await Mantra.find().sort({ createdAt: -1 }).limit(50);
        if (mantras.length > 0) {
            return res.status(200).json({
                success: true,
                count: mantras.length,
                shlokas: mantras
            });
        }
        return res.status(200).json({
            success: true,
            count: DEFAULT_SHLOKAS.length,
            shlokas: DEFAULT_SHLOKAS
        });
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: error.message
        });
    }
};
