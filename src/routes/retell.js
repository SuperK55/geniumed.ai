const router = require('express').Router();
const { retell, n8n } = require('../config/env');
const supabase = require('../services/supabase');
const logger = require('../utils/logger');

// Verify Retell webhook with a shared secret header
function verifyRetell(req, res, next) {
  const got = req.headers['x-retell-secret'];
  if (!retell.secret || got === retell.secret) return next();
  return res.status(403).json({ ok: false, error: 'Invalid Retell secret' });
}

// Retell action webhook: send_payment | reschedule | divergent | note
router.post('/action', verifyRetell, async (req, res) => {
  const { action, leadId, amount, currency, notes, options, message } = req.body || {};

  // Lightweight audit in messages table
  try {
    await supabase
      .from('messages')
      .insert({
        lead_id: leadId || null,
        channel: 'voice',
        direction: 'in',
        body: `[retell:${action}] ${message || notes || ''}`,
        meta_json: req.body || {}
      });
  } catch (e) {
    // non-fatal
  }

  try {
    if (action === 'send_payment') {
      if (n8n.sendPaymentUrl) {
        await fetch(n8n.sendPaymentUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-Secret': n8n.secret },
          body: JSON.stringify({
            leadId,
            amount: amount || 100,
            currency: currency || 'USD',
            channel: 'whatsapp'
          })
        });
      }
      await supabase.from('leads').update({ status: 'payment_pending' }).eq('id', leadId);
    }

    if (action === 'reschedule') {
      // Store preference; real booking handled in Milestone 3
      await supabase.from('leads').update({ status: 'called' }).eq('id', leadId);
    }

    if (action === 'divergent') {
      await supabase.from('leads').update({ status: 'divergent' }).eq('id', leadId);
    }
  } catch (e) {
    logger.error('retell/action failed', e);
  }

  res.json({ ok: true });
});

module.exports = router;
