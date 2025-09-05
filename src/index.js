require('dotenv').config();
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');

const { jsonParser, urlEncodedParser } = require('./middlewares/bodyParsers');
const rateLimit = require('./middlewares/rateLimit');
const logger = require('./utils/logger');
const healthRoutes = require('./routes/health');
const voiceRoutes = require('./routes/voice');
const retellRoutes = require('./routes/retell');
const leadsRoutes = require('./routes/leads');
const { startScheduler } = require('./services/scheduler');


const app = express();

// Security & parsing
app.use(helmet());
app.use(cors({ origin: true, credentials: false }));
app.use(urlEncodedParser); // Twilio sends application/x-www-form-urlencoded
app.use(jsonParser);

startScheduler();

// Simple rate-limit on webhooks
app.use('/voice', rateLimit);
app.use('/retell', rateLimit);
app.use('/leads', rateLimit);

// Routes
app.use('/health', healthRoutes);
app.use('/voice', voiceRoutes);
app.use('/retell', retellRoutes);
app.use('/leads', leadsRoutes);

// Fallback
app.use((req, res) => res.status(404).json({ ok: false, error: 'Not found' }));

const port = process.env.PORT || 8080;
app.listen(port, () => logger.info(`Server running on http://localhost:${port}`));
