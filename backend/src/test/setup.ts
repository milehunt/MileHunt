process.env.NODE_ENV = 'test';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/milehunt_test';
process.env.JWT_SECRET = 'vitest-only-secret-key-at-least-32-chars';
process.env.JWT_EXPIRES_IN = '1h';
process.env.COOKIE_NAME = 'milehunt_token';
process.env.AUTH_RATE_LIMIT_WINDOW_MS = '60000';
process.env.AUTH_RATE_LIMIT_MAX = '100';
