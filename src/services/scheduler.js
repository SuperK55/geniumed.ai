const supabase = require('./supabase');
const logger = require('../utils/logger');
const { makeCall } = require('./twilio');
const { twilio: t } = require('../config/env');

const TICK_MS = 30_000; // poll every 30s

async function pickDueJobs(batch = 5) {
  // Atomically claim jobs (best effort)
  const { data: jobs, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('status', 'queued')
    .lte('run_at', new Date().toISOString())
    .order('run_at', { ascending: true })
    .limit(batch);
  if (error || !jobs?.length) return [];

  // Mark as processing
  for (const j of jobs) {
    await supabase.from('jobs')
      .update({ status: 'processing', attempts: j.attempts + 1, updated_at: new Date().toISOString() })
      .eq('id', j.id)
      .eq('status', 'queued');
  }
  return jobs;
}

async function processJob(job) {
  try {
    if (job.type === 'call_retry') {
      const { lead_id, attempt } = job.payload || {};
      if (!lead_id) throw new Error('job payload missing lead_id');

      // Read the lead
      const { data: lead, error: e1 } = await supabase.from('leads').select('*').eq('id', lead_id).single();
      if (e1 || !lead) throw new Error('lead not found');

      // place outbound call again
      const twimlUrl = `${process.env.PUBLIC_URL}/voice/twiml?leadId=${lead.id}`;
      const call = await makeCall({ to: lead.phone, url: twimlUrl, from: t.from });

      // log call
      await supabase.from('calls').insert({
        lead_id: lead.id,
        twilio_sid: call.sid,
        started_at: new Date().toISOString(),
        outcome: 'initiated'
      });

      // increment attempts on lead
      await supabase.from('leads')
        .update({ call_attempts: (lead.call_attempts || 0) + 1 })
        .eq('id', lead.id);

      // done
      await supabase.from('jobs').update({ status: 'done', updated_at: new Date().toISOString() }).eq('id', job.id);
      return;
    }

    // Unknown job
    await supabase.from('jobs').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', job.id);
  } catch (err) {
    logger.error('job failed', err);
    await supabase.from('jobs').update({ status: 'failed', updated_at: new Date().toISOString() }).eq('id', job.id);
  }
}

function startScheduler() {
  setInterval(async () => {
    try {
      const jobs = await pickDueJobs();
      for (const job of jobs) await processJob(job);
    } catch (e) {
      // keep loop alive
    }
  }, TICK_MS);
}

module.exports = { startScheduler };
