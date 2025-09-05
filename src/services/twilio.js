const Twilio = require('twilio');
const { twilio: t } = require('../config/env');

const client = (t.sid && t.token) ? new Twilio(t.sid, t.token) : null;

async function makeCall({ to, from = t.from, url }) {
  if (!client) throw new Error('Twilio client not configured');
  return client.calls.create({
    to, from, url,
    record: true,  // ← ADD THIS LINE
    recordingStatusCallback: process.env.PUBLIC_URL + '/voice/recording-ready',  // ← ADD THIS LINE
    statusCallback: process.env.PUBLIC_URL + '/voice/status',
    statusCallbackEvent: ['initiated','ringing','answered','completed','no-answer','busy','failed']
  });
}

module.exports = { client, makeCall };
