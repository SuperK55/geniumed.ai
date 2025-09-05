module.exports = {
    port: process.env.PORT || 8080,
    publicUrl: process.env.PUBLIC_URL || '',
    twilio: {
      sid: process.env.TWILIO_ACCOUNT_SID,
      token: process.env.TWILIO_AUTH_TOKEN,
      from: process.env.TWILIO_VOICE_NUMBER || null,
      validate: String(process.env.TWILIO_VALIDATE_SIGNATURE || 'false').toLowerCase() === 'true'
    },
    retell: {
      agentId: process.env.RETELL_AGENT_ID,
      wsKey: process.env.RETELL_WS_KEY,
      secret: process.env.RETELL_SHARED_SECRET
    },
    supabase: {
      url: process.env.SUPABASE_URL,
      serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY
    },
    n8n: {
      sendPaymentUrl: process.env.N8N_SEND_PAYMENT_URL || '',
      statusUrl: process.env.N8N_STATUS_URL || '',
      recordingUrl: process.env.N8N_RECORDING_URL || '',
      secret: process.env.N8N_SHARED_SECRET || ''
    }
  };
  