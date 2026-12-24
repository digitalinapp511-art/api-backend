const express = require("express");
const router = express.Router();
const { getShlokas } = require("../controllers/shlokaController");

router.get("/", getShlokas);

module.exports = router;
