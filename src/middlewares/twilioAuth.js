const twilio = require('twilio');
const { publicUrl, twilio: twCfg } = require('../config/env');
const logger = require('../utils/logger');

// Use only when PUBLIC_URL is stable (ngrok URL changes break validation)
function twilioAuth(req, res, next) {
  if (!twCfg.validate) return next();

  const signature = req.headers['x-twilio-signature'];
  if (!signature) return res.status(403).send('Missing Twilio signature');

  const url = publicUrl + req.originalUrl;
  const valid = twilio.validateRequest(twCfg.token, signature, url, req.body);
  if (!valid) {
    logger.warn('Invalid Twilio signature on ' + req.originalUrl);
    return res.status(403).send('Invalid Twilio signature');
  }
  next();
}

module.exports = twilioAuth;
