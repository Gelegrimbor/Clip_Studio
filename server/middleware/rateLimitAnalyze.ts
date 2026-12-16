import type { NextFunction, Request, Response } from 'express';
import { APP_CONFIG } from '../../src/config/app.config.ts';
import { ApiError } from './errorHandler.ts';

const ipRequestTimestamps = new Map<string, number[]>();

function getClientIp(req: Request): string {
  const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
  return rawIp.startsWith('::ffff:') ? rawIp.slice(7) : rawIp;
}

function pruneExpiredEntries(now: number, windowMs: number) {
  if (ipRequestTimestamps.size <= 1000) return;
  const cutoff = now - windowMs;
  for (const [ip, timestamps] of ipRequestTimestamps.entries()) {
    const active = timestamps.filter((ts) => ts > cutoff);
    if (active.length === 0) {
      ipRequestTimestamps.delete(ip);
    } else {
      ipRequestTimestamps.set(ip, active);
    }
  }
}

export function rateLimitAnalyze(req: Request, res: Response, next: NextFunction) {
  const now = Date.now();
  const windowMs = APP_CONFIG.ANALYZE_RATE_LIMIT_WINDOW_MS;
  const maxRequests = APP_CONFIG.ANALYZE_RATE_LIMIT_MAX_REQUESTS;
  const cutoff = now - windowMs;
  const clientIp = getClientIp(req);

  pruneExpiredEntries(now, windowMs);

  const existing = ipRequestTimestamps.get(clientIp) ?? [];
  const recent = existing.filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    ipRequestTimestamps.set(clientIp, recent);
    const oldestActive = recent[0] ?? now;
    const retryAfterSec = Math.max(1, Math.ceil((oldestActive + windowMs - now) / 1000));
    res.setHeader('Retry-After', String(retryAfterSec));
    next(
      new ApiError(
        429,
        'RATE_LIMITED',
        'Too many AI requests – try again later or edit manually'
      )
    );
    return;
  }

  recent.push(now);
  ipRequestTimestamps.set(clientIp, recent);
  next();
}
