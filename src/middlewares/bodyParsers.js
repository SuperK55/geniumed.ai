const express = require('express');

// Twilio webhooks default to x-www-form-urlencoded
const urlEncodedParser = express.urlencoded({ extended: false });
const jsonParser = express.json({ limit: '1mb' });

module.exports = { urlEncodedParser, jsonParser };
