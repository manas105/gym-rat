import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import type { NextFunction, Request, Response } from 'express';

// Simple in-memory rate limiter for auth endpoints (per IP)
const authBuckets = new Map<string, { count: number; resetAt: number }>();
const AUTH_WINDOW_MS = 60 * 1000;
const AUTH_MAX_REQUESTS = 20;

function authRateLimiter(req: Request, res: Response, next: NextFunction) {
  if (req.path === '/api/auth/login' || req.path === '/api/auth/register') {
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = authBuckets.get(key);

    if (!bucket || now > bucket.resetAt) {
      authBuckets.set(key, { count: 1, resetAt: now + AUTH_WINDOW_MS });
    } else {
      bucket.count += 1;
      if (bucket.count > AUTH_MAX_REQUESTS) {
        res.status(429).json({
          statusCode: 429,
          message: 'Too many authentication attempts. Please try again later.',
        });
        return;
      }
    }
  }
  next();
}

function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (process.env.NODE_ENV === 'production') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  const httpAdapter = app.getHttpAdapter();
  const instance = httpAdapter.getInstance();
  if (typeof instance?.disable === 'function') {
    instance.disable('x-powered-by');
  }

  app.use(securityHeaders);
  app.use(authRateLimiter);

  const configuredOrigins = process.env.CORS_ORIGINS?.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  app.enableCors({
    origin: configuredOrigins?.length
      ? configuredOrigins
      : 'http://localhost:3000',
    allowedHeaders: ['Content-Type', 'Authorization'],
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  app.enableShutdownHooks();

  await app.listen(Number(process.env.PORT ?? 5000), '0.0.0.0');
}
bootstrap();
