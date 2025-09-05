const router = require('express').Router();
const twilioAuth = require('../middlewares/twilioAuth');
const { retell, n8n } = require('../config/env');
const logger = require('../utils/logger');
const supabase = require('../services/supabase');
const { VoiceResponse } = require('twilio').twiml;


// 1) TwiML: start Media Stream to Retell (Option A)
router.get('/twiml', twilioAuth, async (req, res) => {
  const vr = new VoiceResponse();
  vr.say({ language: 'pt-BR' }, 'Um momento, vou conectar você ao assistente.');
  vr.start().stream({
    url: `wss://api.retellai.com/twilio-media-streams?agent_id=${process.env.RETELL_AGENT_ID}&api_key=${process.env.RETELL_WS_KEY}&lead_id=${encodeURIComponent(req.query.leadId||'')}`
  });
  vr.pause({ length: 600 });
  res.type('text/xml').send(vr.toString());
});

// 2) (Optional) Fallback IVR using <Gather> if you ever want a non-stream mode
router.get('/twiml-fallback', twilioAuth, async (req, res) => {
  const vr = new VoiceResponse();
  const g = vr.gather({
    input: 'speech',
    action: '/voice/turn',
    method: 'POST',
    speechTimeout: 'auto'
  });
  g.say({ language: 'pt-BR' }, 'Olá! Obrigado por atender. Posso confirmar seu nome completo?');
  res.type('text/xml').send(vr.toString());
});

// 3) (Optional) Turn handler for fallback flow
router.post('/turn', twilioAuth, async (req, res) => {
  const { SpeechResult = '', CallSid } = req.body;
  const vr = new VoiceResponse();

  const text = String(SpeechResult).toLowerCase();
  if (text.includes('pagar') || text.includes('payment')) {
    vr.say({ language: 'pt-BR' }, 'Perfeito. Vou enviar o link de pagamento agora. Obrigado!');
    try {
      if (n8n.sendPaymentUrl) {
        await fetch(n8n.sendPaymentUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Secret': n8n.secret },
          body: JSON.stringify({ callSid: CallSid, channel: 'whatsapp', amount: 100, currency: 'USD' })
        });
      }
    } catch (e) { /* swallow for demo */ }
    return res.type('text/xml').send(vr.toString());
  }
  const g = vr.gather({ input: 'speech', action: '/voice/turn', method: 'POST', speechTimeout: 'auto' });
  g.say({ language: 'pt-BR' }, 'Entendi. Poderia confirmar seu nome e cidade?');
  res.type('text/xml').send(vr.toString());
});

// 4) Twilio Status Callback -> forward to n8n (retries etc.)
function parseBackoff() {
  const arr = (process.env.CALL_RETRY_BACKOFF || '120,360,1440')
    .split(',').map(s => parseInt(s.trim(), 10)).filter(n => Number.isFinite(n) && n > 0);
  return arr.length ? arr : [120, 360, 1440];
}
const MAX_RETRIES = parseInt(process.env.MAX_CALL_RETRIES || '3', 10);

// Twilio Status Callback
router.post('/status', twilioAuth, async (req, res) => {
  res.sendStatus(200); // acknowledge immediately

  try {
    const { CallSid, CallStatus, To, From } = req.body;

    // find the call row
    const { data: callRows } = await supabase.from('calls').select('*').eq('twilio_sid', CallSid).limit(1);
    const callRow = callRows?.[0];

    // if we cannot find call by SID, we can still try to match by latest lead phone (optional)
    let leadId = callRow?.lead_id;
    if (!leadId) {
      const { data: leadGuess } = await supabase.from('leads').select('id').eq('phone', To).order('created_at', { ascending:false }).limit(1);
      leadId = leadGuess?.[0]?.id || null;
    }

    // update calls row outcome
    if (callRow) {
      await supabase.from('calls').update({
        outcome: CallStatus,
        ended_at: ['completed','failed','busy','no-answer'].includes(CallStatus) ? new Date().toISOString() : null
      }).eq('id', callRow.id);
    }

    // handle retryable statuses
    const retryable = ['no-answer','busy','failed'];
    if (leadId && retryable.includes(String(CallStatus))) {
      const { data: lead } = await supabase.from('leads').select('*').eq('id', leadId).single();

      const attempts = lead?.call_attempts || 0;
      if (attempts < MAX_RETRIES) {
        const backoff = parseBackoff();
        const delayMin = backoff[Math.min(attempts, backoff.length - 1)];
        const runAt = new Date(Date.now() + delayMin * 60 * 1000).toISOString();

        // enqueue retry job
        await supabase.from('jobs').insert({
          type: 'call_retry',
          payload: { lead_id: leadId, attempt: attempts + 1, last_call_sid: CallSid },
          run_at: runAt
        });

        // (optional) also update lead status
        await supabase.from('leads').update({ status: 'called' }).eq('id', leadId);
      }
    }
  } catch (e) {
    logger.error('status hook error', e);
  }
});

// 5) Recording Status Callback -> forward to n8n (archive + Whisper)
router.post('/recording-ready', twilioAuth, async (req, res) => {
  res.sendStatus(200);
  if (!n8n.recordingUrl) return;
  try {
    await fetch(n8n.recordingUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Secret': n8n.secret },
      body: JSON.stringify(req.body)
    });
  } catch (e) {
    logger.error('Forward recording to n8n failed', e);
  }
});

module.exports = router;
