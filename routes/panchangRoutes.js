const express = require("express");
const router = express.Router();

const {
    getChoghadiya,
    getShubhMuhurats,
    calculateKundli
} = require("../controllers/panchangController");

router.get("/choghadiya", getChoghadiya);
router.get("/muhurats", getShubhMuhurats);
router.post("/kundli", calculateKundli);

module.exports = router;
