// Tiny in-memory limiter (sufficient for dev/staging). Replace with Redis in prod if needed.
const WINDOW_MS = 10 * 1000;
const MAX_HITS = 50;
const hits = new Map();

module.exports = function rateLimit(req, res, next) {
  const key = req.ip + ':' + req.path;
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  if (!hits.has(key)) hits.set(key, []);
  const arr = hits.get(key);

  // prune
  while (arr.length && arr[0] < windowStart) arr.shift();
  arr.push(now);

  if (arr.length > MAX_HITS) {
    return res.status(429).json({ ok: false, error: 'Too many requests' });
  }
  next();
};
