import type { NextFunction, Request, Response } from 'express';
import { APP_CONFIG } from '../../src/config/app.config.ts';
import { ApiError } from './errorHandler.ts';

function isValidMono16kWavHeader(buf: Buffer): { valid: boolean; reason?: string } {
  if (buf.length < 44) {
    return { valid: false, reason: 'Audio file is too small to be a valid WAV file.' };
  }
  const riff = buf.toString('ascii', 0, 4);
  const wave = buf.toString('ascii', 8, 12);
  if (riff !== 'RIFF' || wave !== 'WAVE') {
    return { valid: false, reason: 'Invalid WAV container header.' };
  }
  const channels = buf.readUInt16LE(22);
  const sampleRate = buf.readUInt32LE(24);
  if (channels !== APP_CONFIG.WAV_CHANNELS) {
    return {
      valid: false,
      reason: `Expected mono (${APP_CONFIG.WAV_CHANNELS} channel) WAV audio.`,
    };
  }
  if (sampleRate !== APP_CONFIG.WAV_SAMPLE_RATE_HZ) {
    return {
      valid: false,
      reason: `Expected ${APP_CONFIG.WAV_SAMPLE_RATE_HZ} Hz WAV audio.`,
    };
  }
  return { valid: true };
}

export function validateWavRequest(req: Request, _res: Response, next: NextFunction) {
  const contentType = (req.headers['content-type'] || '').toLowerCase();
  if (!contentType.includes('audio/wav') && !contentType.includes('audio/x-wav')) {
    next(
      new ApiError(
        415,
        'UNSUPPORTED_MEDIA_TYPE',
        'Content-Type must be audio/wav (mono 16kHz WAV).'
      )
    );
    return;
  }

  const body = req.body;
  if (!Buffer.isBuffer(body) || body.length === 0) {
    next(new ApiError(400, 'EMPTY_BODY', 'Missing WAV audio payload.'));
    return;
  }

  if (body.length > APP_CONFIG.ANALYZE_MAX_WAV_BYTES) {
    next(
      new ApiError(
        413,
        'PAYLOAD_TOO_LARGE',
        'Audio payload exceeds the 12 MB limit.'
      )
    );
    return;
  }

  const check = isValidMono16kWavHeader(body);
  if (!check.valid) {
    next(new ApiError(400, 'INVALID_WAV', check.reason || 'Invalid WAV audio.'));
    return;
  }

  next();
}
