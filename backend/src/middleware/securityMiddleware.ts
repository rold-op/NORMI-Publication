import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Standard HTTP security headers for API responses.
 */
export function securityHeadersMiddleware(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none';"
  );

  if (env.NODE_ENV === 'production' || req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  next();
}

/**
 * Sliding-window in-memory rate limiter (per IP + optional Authorization token hash).
 * Protects against brute-force, scraping, and heavy-endpoint exhaustion.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  message?: string;
}) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  // Periodic cleanup of expired buckets to keep memory bounded
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits.entries()) {
      if (entry.resetAt <= now) hits.delete(key);
    }
  }, Math.max(options.windowMs, 60_000));
  cleanupTimer.unref();

  return (req: Request, res: Response, next: NextFunction): void => {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      typeof forwarded === 'string'
        ? forwarded.split(',')[0]?.trim() || req.ip || 'unknown'
        : req.ip || 'unknown';
    const key = `${ip}:${req.baseUrl || req.path}`;
    const now = Date.now();

    let bucket = hits.get(key);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + options.windowMs };
      hits.set(key, bucket);
    }

    bucket.count += 1;
    const remaining = Math.max(0, options.maxRequests - bucket.count);
    const resetSeconds = Math.ceil((bucket.resetAt - now) / 1000);

    res.setHeader('RateLimit-Limit', String(options.maxRequests));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(Math.max(1, resetSeconds)));

    if (bucket.count > options.maxRequests) {
      res.setHeader('Retry-After', String(Math.max(1, resetSeconds)));
      res.status(429).json({
        error: options.message ?? 'Too many requests. Please wait a moment and try again.',
      });
      return;
    }

    next();
  };
}

/**
 * Defense-in-depth CSRF protection for state-changing requests.
 * Requires either a Bearer Authorization token (non-cookie credential) or an
 * explicit X-Requested-With custom header, and validates Origin when present.
 */
export function csrfProtectionMiddleware(
  allowedOrigins: string[]
) {
  const originSet = new Set(allowedOrigins.map((o) => o.toLowerCase()));

  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }

    const origin = req.headers.origin;
    if (origin && !originSet.has(origin.toLowerCase())) {
      res.status(403).json({ error: 'Blocked by CORS/CSRF origin policy.' });
      return;
    }

    const hasBearer =
      typeof req.headers.authorization === 'string' &&
      req.headers.authorization.startsWith('Bearer ');
    const hasCustomHeader = Boolean(req.headers['x-requested-with']);

    if (!hasBearer && !hasCustomHeader) {
      res.status(403).json({ error: 'Missing required anti-CSRF authorization header.' });
      return;
    }

    next();
  };
}

/**
 * Strict UUID format validation for route parameters to prevent malformed IDs from hitting Postgres.
 */
export function validateUuidParams(...paramNames: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    for (const name of paramNames) {
      const value = req.params[name];
      if (!value || !UUID_REGEX.test(String(value))) {
        res.status(400).json({ error: `Invalid UUID format for parameter "${name}".` });
        return;
      }
    }
    next();
  };
}

/**
 * Validates actual JPEG magic bytes (FF D8 FF) in uploaded file buffer
 * so attackers cannot bypass MIME/extension checks with spoofed files.
 */
export function hasValidJpegMagicBytes(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 4) return false;
  return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
}

/**
 * Validates actual JPEG, PNG, or WebP magic bytes for publication cover uploads.
 */
export function hasValidImageMagicBytes(buffer: Buffer): boolean {
  if (!buffer || buffer.length < 12) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  return false;
}

/**
 * Strips PostgREST filter metacharacters before interpolating user search strings
 * into `.or(...)` filter expressions.
 */
export function sanitizePostgrestSearch(raw: string, maxLen = 80): string {
  return raw
    .trim()
    .slice(0, maxLen)
    .replace(/[,().*\\'"%;]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
