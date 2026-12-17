const jwt = require('jsonwebtoken');
const env = require('../config/env');
const userRepo = require('../repositories/userRepo');

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Authentication token required.' });
    }
    const token = authHeader.slice(7).trim();
    const payload = jwt.verify(token, env.jwt.secret);
    const user = await userRepo.findById(payload.sub);
    if (!user || !user.is_active) {
      return res.status(401).json({ error: 'User account not found or inactive.' });
    }
    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Insufficient permissions for this resource.' });
    }
    next();
  };
}

module.exports = {
  authenticate,
  requireRole,
};
