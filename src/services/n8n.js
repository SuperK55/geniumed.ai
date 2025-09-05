const { n8n } = require('../config/env');

async function postToN8n(url, payload) {
  if (!url) return { ok: false, skipped: true };
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Secret': n8n.secret },
    body: JSON.stringify(payload || {})
  });
  return { ok: res.ok, status: res.status, data: await safeJson(res) };
}

async function safeJson(res) {
  try { return await res.json(); } catch { return null; }
}

module.exports = { postToN8n };
