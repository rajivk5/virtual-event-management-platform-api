const JWT_SECRET = process.env.JWT_SECRET || 'development-only-change-me';

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = { JWT_SECRET, TOKEN_EXPIRY: '1h' };
