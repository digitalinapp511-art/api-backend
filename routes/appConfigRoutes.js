const express = require("express");
const router = express.Router();
const { getPublicAppConfig } = require("../controllers/appConfigController");

router.get("/", getPublicAppConfig);

module.exports = router;
