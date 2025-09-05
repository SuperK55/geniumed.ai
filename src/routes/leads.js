const router = require('express').Router();
const supabase = require('../services/supabase');
const { toE164BR, mapSpecialty, cleanName } = require('../utils/leadNorm');
const { twilio: t } = require('../config/env');
const Twilio = require('twilio');
const client = new Twilio(t.sid, t.token);

router.post('/', async (req, res) => {
  try {
    const { name, phone, specialty, reason, source } = req.body || {};
    const normalizedPhone = toE164BR(phone);
    const payload = {
      name: cleanName(name),
      phone: normalizedPhone,
      phone_last4: normalizedPhone.replace(/\D/g,'').slice(-4),
      specialty: mapSpecialty(specialty),
      reason: String(reason||'').trim(),
      source: source || 'web',
      status: 'new',
      call_attempts: 0
    };

    // 1) Insert lead (let DB generate uuid)
    const { data: leadRow, error } = await supabase
      .from('leads').insert(payload).select().single();
    if (error) throw error;

    // 2) Kick Twilio outbound call → our /voice/twiml (Retell stream)
    const twimlUrl = `${process.env.PUBLIC_URL}/voice/twiml?leadId=${leadRow.id}`;
    const call = await client.calls.create({
        to: leadRow.phone,
        from: t.from,
        url: twimlUrl,
        record: true,
        recordingStatusCallback: `${process.env.PUBLIC_URL}/voice/recording-ready`,
        statusCallback: process.env.N8N_STATUS_URL || undefined,
        statusCallbackEvent: ['initiated','ringing','answered','completed']
    });

    // 3) Log call row (optional here; or rely on status callback later)
    await supabase.from('calls').insert({
      lead_id: leadRow.id,
      twilio_sid: call.sid,
      started_at: new Date().toISOString(),
      outcome: 'initiated'
    });

    res.json({ ok: true, lead: leadRow, callSid: call.sid });
  } catch (e) {
    res.status(400).json({ ok: false, error: e.message || String(e) });
  }
});

module.exports = router;
