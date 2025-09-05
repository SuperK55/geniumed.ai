const router = require('express').Router();

router.get('/', (req, res) => {
  res.json({ ok: true, service: 'clinic-voice-backend' });
});

module.exports = router;
