import 'dotenv/config';
import crypto from 'crypto';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function parseAiJson<T extends Record<string, unknown>>(rawText: string): T {
  const cleaned = rawText
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) {
    throw new Error('AI tidak mengembalikan respons JSON.');
  }
  const parsed: unknown = JSON.parse(cleaned);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Format respons AI tidak valid.');
  }
  return parsed as T;
}

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

// --- Admin Authentication Configuration & Helpers ---
const AUTH_DATA_DIR =
  process.env.VERCEL === '1'
    ? path.join(os.tmpdir(), 'raportku5-auth')
    : path.resolve(__dirname, '.data');
const AUTH_STORE_FILE = path.join(AUTH_DATA_DIR, 'admin-auth.json');
const SESSION_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_REVOKED_SESSIONS = 500;
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const MAX_AUTH_ATTEMPTS = 10;
const MAX_RATE_BUCKETS = 1000;
const USERNAME_REGEX = /^[a-zA-Z0-9._@-]{3,40}$/;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;

const SESSION_SIGNING_KEY: Buffer =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? Buffer.from(process.env.SESSION_SECRET, 'utf8')
    : crypto.randomBytes(32);

interface StoredAdminRecord {
  username: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
}

interface AdminUserInfo {
  username: string;
  role: 'admin';
  managedByEnv: boolean;
}

interface AuthenticatedRequest extends Request {
  adminUser?: AdminUserInfo;
  sessionJti?: string;
  sessionExpiresAt?: number;
}

const revokedSessions = new Map<string, number>();
const authRateBuckets = new Map<string, { count: number; resetAt: number }>();
let minTokenIssuedAt = 0;
let setupInProgress = false;

function getEnvAdminConfig(): { configured: boolean; username: string; password: string } {
  const password = process.env.ADMIN_PASSWORD ?? '';
  const configured = password.trim().length > 0;
  const rawUser = (process.env.ADMIN_USERNAME ?? '').trim();
  const username = (rawUser || 'admin').toLowerCase();
  return { configured, username, password };
}

function readStoredAdmin(): StoredAdminRecord | null {
  try {
    const resolved = path.resolve(AUTH_STORE_FILE);
    if (!resolved.startsWith(AUTH_DATA_DIR + path.sep)) return null;
    if (!fs.existsSync(resolved)) return null;
    const raw = fs.readFileSync(resolved, 'utf8');
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const rec = parsed as Partial<StoredAdminRecord>;
    if (
      typeof rec.username !== 'string' ||
      typeof rec.passwordHash !== 'string' ||
      !rec.passwordHash.startsWith('scrypt$')
    ) {
      return null;
    }
    return {
      username: rec.username.trim().toLowerCase(),
      passwordHash: rec.passwordHash,
      createdAt: typeof rec.createdAt === 'string' ? rec.createdAt : new Date().toISOString(),
      updatedAt: typeof rec.updatedAt === 'string' ? rec.updatedAt : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function getAuthState(): { configured: boolean; needsSetup: boolean; managedByEnv: boolean } {
  const envCfg = getEnvAdminConfig();
  if (envCfg.configured) {
    return { configured: true, needsSetup: false, managedByEnv: true };
  }
  const stored = readStoredAdmin();
  if (stored) {
    return { configured: true, needsSetup: false, managedByEnv: false };
  }
  return { configured: false, needsSetup: true, managedByEnv: false };
}

function normalizeUsername(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!USERNAME_REGEX.test(trimmed)) return null;
  return trimmed.toLowerCase();
}

function validatePassword(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  if (raw.length < 8 || raw.length > 128) return null;
  if (raw.trim().length === 0) return null;
  return raw;
}

function timingSafeStringEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPassword(password: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err) {
        reject(err);
        return;
      }
      resolve(`scrypt$${salt}$${derivedKey.toString('hex')}`);
    });
  });
}

function verifyScryptPassword(password: string, storedHash: string): Promise<boolean> {
  return new Promise((resolve) => {
    const parts = storedHash.split('$');
    if (parts.length !== 3 || parts[0] !== 'scrypt') {
      resolve(false);
      return;
    }
    const [, salt, hexDigest] = parts;
    if (!salt || !hexDigest || hexDigest.length !== 128 || !/^[0-9a-f]+$/i.test(hexDigest)) {
      resolve(false);
      return;
    }
    const expected = Buffer.from(hexDigest, 'hex');
    crypto.scrypt(password, salt, 64, SCRYPT_OPTIONS, (err, derivedKey) => {
      if (err || derivedKey.length !== expected.length) {
        resolve(false);
        return;
      }
      resolve(crypto.timingSafeEqual(derivedKey, expected));
    });
  });
}

function getClientKey(req: Request, bucket: string): string {
  const ip = typeof req.ip === 'string' && req.ip ? req.ip : 'unknown';
  return `${bucket}:${ip}`;
}

function checkRateLimit(key: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = authRateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    if (entry) authRateBuckets.delete(key);
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= MAX_AUTH_ATTEMPTS) {
    return { allowed: false, retryAfterSec: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)) };
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordRateFailure(key: string): void {
  const now = Date.now();
  if (authRateBuckets.size >= MAX_RATE_BUCKETS) {
    for (const [k, v] of authRateBuckets.entries()) {
      if (v.resetAt <= now) authRateBuckets.delete(k);
    }
  }
  const entry = authRateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    authRateBuckets.set(key, { count: 1, resetAt: now + AUTH_RATE_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearRateFailures(key: string): void {
  authRateBuckets.delete(key);
}

function pruneRevokedSessions(): void {
  const now = Date.now();
  for (const [jti, expiresAt] of revokedSessions.entries()) {
    if (expiresAt <= now) {
      revokedSessions.delete(jti);
    }
  }
  while (revokedSessions.size >= MAX_REVOKED_SESSIONS) {
    const oldestKey = revokedSessions.keys().next().value;
    if (!oldestKey) break;
    revokedSessions.delete(oldestKey);
  }
}

function revokeSession(jti: string, expiresAt: number): void {
  pruneRevokedSessions();
  revokedSessions.set(jti, expiresAt);
}

function signSessionPayload(encodedPayload: string): string {
  return crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(encodedPayload).digest('base64url');
}

function createAdminSession(
  username: string,
  issuedAt?: number
): { token: string; expiresAt: number; jti: string } {
  pruneRevokedSessions();
  const now = issuedAt ?? Math.max(Date.now(), minTokenIssuedAt);
  const expiresAt = now + SESSION_TTL_MS;
  const jti = crypto.randomBytes(24).toString('base64url');
  const payload = { jti, sub: username, role: 'admin', iat: now, exp: expiresAt };
  const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = signSessionPayload(encodedPayload);
  return { token: `${encodedPayload}.${signature}`, expiresAt, jti };
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (typeof header !== 'string') return null;
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token || token.length > 2048) return null;
  return token;
}

function verifyAdminSessionToken(
  token: string
): { jti: string; username: string; role: 'admin'; expiresAt: number; managedByEnv: boolean } | null {
  const parts = token.split('.');
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;
  const [encodedPayload, providedSig] = parts;
  const expectedSig = signSessionPayload(encodedPayload);
  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(encodedPayload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
  const payload = parsed as {
    jti?: unknown;
    sub?: unknown;
    role?: unknown;
    iat?: unknown;
    exp?: unknown;
  };
  if (
    typeof payload.jti !== 'string' ||
    typeof payload.sub !== 'string' ||
    payload.role !== 'admin' ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number'
  ) {
    return null;
  }

  const now = Date.now();
  if (payload.exp <= now || payload.iat < minTokenIssuedAt) return null;

  const revokedUntil = revokedSessions.get(payload.jti);
  if (revokedUntil !== undefined) {
    if (revokedUntil > now) return null;
    revokedSessions.delete(payload.jti);
  }

  const envCfg = getEnvAdminConfig();
  if (envCfg.configured) {
    if (!timingSafeStringEqual(payload.sub, envCfg.username)) {
      return null;
    }
    return {
      jti: payload.jti,
      username: envCfg.username,
      role: 'admin',
      expiresAt: payload.exp,
      managedByEnv: true,
    };
  }

  const stored = readStoredAdmin();
  if (!stored || !timingSafeStringEqual(payload.sub, stored.username)) {
    return null;
  }
  const updatedMs = Date.parse(stored.updatedAt);
  if (Number.isFinite(updatedMs) && payload.iat < updatedMs) {
    return null;
  }

  return {
    jti: payload.jti,
    username: stored.username,
    role: 'admin',
    expiresAt: payload.exp,
    managedByEnv: false,
  };
}

function requireAdminAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const token = extractBearerToken(req);
  if (!token) {
    res
      .status(401)
      .setHeader('Cache-Control', 'no-store')
      .json({ error: 'Akses ditolak. Silakan masuk sebagai admin terlebih dahulu.' });
    return;
  }
  const verified = verifyAdminSessionToken(token);
  if (!verified) {
    res
      .status(401)
      .setHeader('Cache-Control', 'no-store')
      .json({ error: 'Sesi admin tidak valid atau telah berakhir. Silakan masuk kembali.' });
    return;
  }
  req.adminUser = {
    username: verified.username,
    role: verified.role,
    managedByEnv: verified.managedByEnv,
  };
  req.sessionJti = verified.jti;
  req.sessionExpiresAt = verified.expiresAt;
  next();
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY belum tersedia di lingkungan server. Pastikan kunci API dikonfigurasi di Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || '');
  const lower = raw.toLowerCase();
  if (
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthenticated') ||
    lower.includes('403')
  ) {
    return {
      status: 403,
      message:
        'Kunci API Gemini belum aktif atau tidak valid. Silakan periksa kunci API Anda di menu Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message:
        'Kuota permintaan Gemini AI sedang penuh sementara. Silakan tunggu beberapa detik lalu coba lagi.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 502,
      message: 'Model Gemini AI tidak tersedia sementara. Silakan coba kembali.',
    };
  }
  return {
    status: 500,
    message: raw || 'Gagal memproses permintaan Gemini AI.',
  };
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  params: Parameters<GoogleGenAI['models']['generateContent']>[0],
  maxRetries = 2
) {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await ai.models.generateContent(params);
    } catch (err) {
      lastError = err;
      const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
      const isTransient =
        msg.includes('429') ||
        msg.includes('500') ||
        msg.includes('502') ||
        msg.includes('503') ||
        msg.includes('unavailable') ||
        msg.includes('timeout') ||
        msg.includes('econnreset') ||
        msg.includes('fetch failed');
      if (!isTransient || attempt === maxRetries) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 650 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

export function createApiApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof SyntaxError && 'body' in err) {
      res.status(400).json({ error: 'Format data JSON tidak valid.' });
      return;
    }
    next(err);
  });

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'raportku-5-api' });
  });

  app.use('/api/auth', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.get('/api/auth/status', (_req, res) => {
    res.json(getAuthState());
  });

  app.post('/api/auth/setup', async (req, res) => {
    const rateKey = getClientKey(req, 'setup');
    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan. Silakan coba lagi dalam ${Math.ceil(rate.retryAfterSec / 60)} menit.`,
      });
      return;
    }

    const state = getAuthState();
    if (!state.needsSetup || setupInProgress) {
      res.status(409).json({ error: 'Akun admin sudah dikonfigurasi. Silakan gunakan halaman login.' });
      return;
    }

    setupInProgress = true;
    try {
      const body = req.body && typeof req.body === 'object' ? req.body : {};
      const username = normalizeUsername((body as { username?: unknown }).username);
      if (!username) {
        recordRateFailure(rateKey);
        res.status(400).json({
          error: 'Username harus terdiri dari 3–40 karakter (huruf, angka, titik, garis bawah, tanda hubung, atau @).',
        });
        return;
      }

      const password = validatePassword((body as { password?: unknown }).password);
      if (!password) {
        recordRateFailure(rateKey);
        res.status(400).json({ error: 'Kata sandi admin minimal 8 karakter dan maksimal 128 karakter.' });
        return;
      }

      const confirmPassword = (body as { confirmPassword?: unknown }).confirmPassword;
      if (
        confirmPassword !== undefined &&
        (typeof confirmPassword !== 'string' || confirmPassword !== password)
      ) {
        recordRateFailure(rateKey);
        res.status(400).json({ error: 'Konfirmasi kata sandi tidak cocok.' });
        return;
      }

      if (!getAuthState().needsSetup) {
        res.status(409).json({ error: 'Akun admin sudah dikonfigurasi.' });
        return;
      }

      const passwordHash = await hashPassword(password);
      const nowMs = Math.max(Date.now(), minTokenIssuedAt);
      const nowIso = new Date(nowMs).toISOString();
      const record: StoredAdminRecord = {
        username,
        passwordHash,
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      fs.mkdirSync(AUTH_DATA_DIR, { recursive: true, mode: 0o700 });
      const resolved = path.resolve(AUTH_STORE_FILE);
      if (!resolved.startsWith(AUTH_DATA_DIR + path.sep)) {
        res.status(500).json({ error: 'Gagal menyimpan konfigurasi admin.' });
        return;
      }
      try {
        fs.writeFileSync(resolved, JSON.stringify(record, null, 2), { flag: 'wx', mode: 0o600 });
      } catch (writeErr: unknown) {
        if ((writeErr as NodeJS.ErrnoException)?.code === 'EEXIST') {
          res.status(409).json({ error: 'Akun admin sudah dikonfigurasi.' });
          return;
        }
        throw writeErr;
      }

      clearRateFailures(rateKey);
      const session = createAdminSession(username, nowMs);
      res.status(201).json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: { username, role: 'admin' as const, managedByEnv: false },
      });
    } catch (err) {
      console.error('Admin setup error:', err);
      res.status(500).json({ error: 'Gagal membuat akun admin. Silakan coba lagi.' });
    } finally {
      setupInProgress = false;
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const rateKey = getClientKey(req, 'login');
    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan login gagal. Coba lagi dalam ${Math.ceil(rate.retryAfterSec / 60)} menit.`,
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const rawUsername = (body as { username?: unknown }).username;
    const rawPassword = (body as { password?: unknown }).password;
    if (
      typeof rawUsername !== 'string' ||
      typeof rawPassword !== 'string' ||
      rawUsername.trim().length === 0 ||
      rawPassword.length === 0 ||
      rawUsername.length > 100 ||
      rawPassword.length > 256
    ) {
      recordRateFailure(rateKey);
      res.status(400).json({ error: 'Masukkan username dan kata sandi admin.' });
      return;
    }

    const inputUsername = rawUsername.trim().toLowerCase();
    const envCfg = getEnvAdminConfig();

    if (envCfg.configured) {
      const userOk = timingSafeStringEqual(inputUsername, envCfg.username);
      const passOk = timingSafeStringEqual(rawPassword, envCfg.password);
      if (!userOk || !passOk) {
        recordRateFailure(rateKey);
        res.status(401).json({ error: 'Username atau kata sandi admin tidak valid.' });
        return;
      }
      clearRateFailures(rateKey);
      const session = createAdminSession(envCfg.username);
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: { username: envCfg.username, role: 'admin' as const, managedByEnv: true },
      });
      return;
    }

    const stored = readStoredAdmin();
    if (!stored) {
      res.status(409).json({
        error: 'Akun admin belum dibuat. Silakan selesaikan pengaturan akun admin pertama.',
        needsSetup: true,
      });
      return;
    }

    const userOk = timingSafeStringEqual(inputUsername, stored.username);
    const passOk = await verifyScryptPassword(rawPassword, stored.passwordHash);
    if (!userOk || !passOk) {
      recordRateFailure(rateKey);
      res.status(401).json({ error: 'Username atau kata sandi admin tidak valid.' });
      return;
    }

    clearRateFailures(rateKey);
    const session = createAdminSession(stored.username);
    res.json({
      token: session.token,
      expiresAt: session.expiresAt,
      user: { username: stored.username, role: 'admin' as const, managedByEnv: false },
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) {
      const verified = verifyAdminSessionToken(token);
      if (verified) {
        revokeSession(verified.jti, verified.expiresAt);
      }
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAdminAuth, (req: AuthenticatedRequest, res) => {
    res.json({
      user: req.adminUser,
      expiresAt: req.sessionExpiresAt,
    });
  });

  app.post('/api/auth/change-password', requireAdminAuth, async (req: AuthenticatedRequest, res) => {
    const rateKey = getClientKey(req, 'change-password');
    const rate = checkRateLimit(rateKey);
    if (!rate.allowed) {
      res.status(429).json({
        error: `Terlalu banyak percobaan. Coba lagi dalam ${Math.ceil(rate.retryAfterSec / 60)} menit.`,
      });
      return;
    }

    const envCfg = getEnvAdminConfig();
    if (envCfg.configured) {
      res.status(403).json({
        error: 'Kata sandi admin dikelola melalui variabel lingkungan ADMIN_PASSWORD di Settings > Secrets.',
      });
      return;
    }

    const stored = readStoredAdmin();
    if (!stored) {
      res.status(409).json({ error: 'Data akun admin tidak ditemukan.' });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const currentPassword = (body as { currentPassword?: unknown }).currentPassword;
    const newPassword = validatePassword((body as { newPassword?: unknown }).newPassword);
    const confirmPassword = (body as { confirmPassword?: unknown }).confirmPassword;

    if (typeof currentPassword !== 'string' || currentPassword.length === 0) {
      res.status(400).json({ error: 'Kata sandi saat ini wajib diisi.' });
      return;
    }
    if (!newPassword) {
      res.status(400).json({ error: 'Kata sandi baru minimal 8 karakter dan maksimal 128 karakter.' });
      return;
    }
    if (typeof confirmPassword !== 'string' || confirmPassword !== newPassword) {
      res.status(400).json({ error: 'Konfirmasi kata sandi baru tidak cocok.' });
      return;
    }
    if (currentPassword === newPassword) {
      res.status(400).json({ error: 'Kata sandi baru harus berbeda dari kata sandi saat ini.' });
      return;
    }

    const currentOk = await verifyScryptPassword(currentPassword, stored.passwordHash);
    if (!currentOk) {
      recordRateFailure(rateKey);
      res.status(403).json({ error: 'Kata sandi saat ini tidak sesuai.' });
      return;
    }

    let tmpFile: string | null = null;
    try {
      const passwordHash = await hashPassword(newPassword);
      const changedAt = Math.max(Date.now(), minTokenIssuedAt + 1);
      const updated: StoredAdminRecord = {
        ...stored,
        passwordHash,
        updatedAt: new Date(changedAt).toISOString(),
      };
      fs.mkdirSync(AUTH_DATA_DIR, { recursive: true, mode: 0o700 });
      const resolved = path.resolve(AUTH_STORE_FILE);
      tmpFile = path.resolve(
        AUTH_DATA_DIR,
        `admin-auth.${crypto.randomBytes(6).toString('hex')}.tmp`
      );
      if (
        !resolved.startsWith(AUTH_DATA_DIR + path.sep) ||
        !tmpFile.startsWith(AUTH_DATA_DIR + path.sep)
      ) {
        res.status(500).json({ error: 'Gagal memperbarui kata sandi admin.' });
        return;
      }
      fs.writeFileSync(tmpFile, JSON.stringify(updated, null, 2), { mode: 0o600 });
      fs.renameSync(tmpFile, resolved);
      tmpFile = null;

      clearRateFailures(rateKey);
      minTokenIssuedAt = changedAt;
      revokedSessions.clear();
      const session = createAdminSession(stored.username, changedAt);
      res.json({
        token: session.token,
        expiresAt: session.expiresAt,
        user: { username: stored.username, role: 'admin' as const, managedByEnv: false },
      });
    } catch (err) {
      if (tmpFile) {
        try {
          fs.unlinkSync(tmpFile);
        } catch {
          // ignore cleanup failure
        }
      }
      console.error('Change password error:', err);
      res.status(500).json({ error: 'Gagal menyimpan kata sandi baru. Silakan coba lagi.' });
    }
  });

  app.use('/api/ai', requireAdminAuth);

  app.get('/api/ai/status', (_req, res) => {
    res.json({
      ok: true,
      configured: Boolean(process.env.GEMINI_API_KEY),
    });
  });

  app.post('/api/ai/analyze-student', async (req, res) => {
    try {
      const { siswa, nilaiList, nilaiSemester1, activeSemester, deepLearning, sekolah } = req.body ?? {};
      if (!siswa || !Array.isArray(nilaiList)) {
        res.status(400).json({ error: 'Data siswa dan daftar nilai diperlukan untuk analisis.' });
        return;
      }

      const ai = getAiClient();

      const nilaiSummary = nilaiList
        .map(
          (item: {
            mapelNama: string;
            kktp: number;
            nilaiAkhir: number;
            sumatifAkhir?: number;
            deskripsiCapaian: string;
          }) =>
            `- ${item.mapelNama}: Nilai Akhir (Sumatif Akhir) ${item.nilaiAkhir} (KKTP ${item.kktp}). Catatan: ${item.deskripsiCapaian || 'Belum ada'}`
        )
        .join('\n');

      const sem1Comparison =
        activeSemester === 2 && Array.isArray(nilaiSemester1) && nilaiSemester1.length > 0
          ? `\nPerbandingan Capaian Semester 1 (sebagai acuan progres menuju Semester 2 & kesiapan Kelas 6):\n${nilaiSemester1
              .map(
                (item: { mapelNama: string; nilaiAkhir: number }) =>
                  `- ${item.mapelNama}: Nilai Sem 1 = ${item.nilaiAkhir}`
              )
              .join('\n')}\nKeputusan Kenaikan Kelas: ${siswa.statusKenaikan || 'Naik ke Kelas VI (Enam)'}\n`
          : '';

      const dlSummary = deepLearning
        ? `Prinsip Pembelajaran Mendalam (skala 1-4):
- Berkesadaran (Mindful): ${deepLearning.berkesadaran}/4
- Bermakna (Meaningful): ${deepLearning.bermakna}/4
- Menggembirakan (Joyful): ${deepLearning.menggembirakan}/4
8 Dimensi Profil Lulusan (skala 1-4):
- Keimanan & Ketakwaan: ${deepLearning.keimanan}/4
- Kewargaan: ${deepLearning.kewargaan}/4
- Penalaran Kritis: ${deepLearning.penalaranKritis}/4
- Kreativitas: ${deepLearning.kreativitas}/4
- Kolaborasi: ${deepLearning.kolaborasi}/4
- Kemandirian: ${deepLearning.kemandirian}/4
- Kesehatan: ${deepLearning.kesehatan}/4
- Komunikasi: ${deepLearning.komunikasi}/4
Catatan Observasi Guru: ${deepLearning.catatanObservasi || '-'}`
        : 'Belum ada data observasi Deep Learning.';

      const prompt = `Analisis perkembangan belajar siswa SD Kelas 5 Kurikulum Merdeka dengan pendekatan Pembelajaran Mendalam (Deep Learning).

Identitas:
- Nama Siswa: ${siswa.namaLengkap}
- NIS/NISN: ${siswa.nis} / ${siswa.nisn}
- Sekolah: ${sekolah?.namaSekolah || 'SD Negeri'} (${sekolah?.semester || 'Semester 1'}, ${sekolah?.tahunAjaran || '2025/2026'})
- Ketidakhadiran: Sakit ${siswa.sakit ?? 0} hari, Izin ${siswa.izin ?? 0} hari, Tanpa Keterangan ${siswa.alpha ?? 0} hari
- Ekstrakurikuler: ${siswa.ekstrakurikuler || '-'}

Capaian Nilai Mata Pelajaran (${sekolah?.semester || 'Semester Aktif'}):
${nilaiSummary}
${sem1Comparison}
Data Observasi Pembelajaran Mendalam (Deep Learning):
${dlSummary}

Buat analisis pedagogis berbahasa Indonesia baku yang hangat, konstruktif, spesifik berdasarkan angka dan dimensi siswa${activeSemester === 2 ? ' (sertakan apresiasi progres dari Semester 1 ke Semester 2 serta kesiapan menuju Kelas 6)' : ''}, serta siap digunakan oleh wali kelas SD Kelas 5 dan orang tua.`;

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          systemInstruction:
            'Anda adalah konsultan pedagogi Sekolah Dasar Indonesia yang ahli dalam Kurikulum Merdeka Fase C (Kelas 5) dan kerangka Pembelajaran Mendalam (Deep Learning: Berkesadaran, Bermakna, Menggembirakan serta 8 Dimensi Profil Lulusan). Gunakan bahasa Indonesia yang santun, empatik, konkret, dan menghindari klise umum.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              ringkasan: {
                type: Type.STRING,
                description: 'Ringkasan komprehensif perkembangan akademik dan karakter siswa dalam 2-3 kalimat.',
              },
              kekuatanUtama: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '3 poin kekuatan akademik atau dimensi profil lulusan yang paling menonjol.',
              },
              areaPenguatan: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: '2-3 poin area kompetensi atau kebiasaan belajar yang perlu pendampingan.',
              },
              strategiMindful: {
                type: Type.STRING,
                description: 'Rekomendasi strategi pembelajaran Berkesadaran (Mindful) konkret untuk guru di kelas.',
              },
              strategiMeaningful: {
                type: Type.STRING,
                description: 'Rekomendasi strategi pembelajaran Bermakna (Meaningful) kontekstual untuk siswa ini.',
              },
              strategiJoyful: {
                type: Type.STRING,
                description: 'Rekomendasi strategi pembelajaran Menggembirakan (Joyful) untuk menjaga motivasi siswa.',
              },
              catatanWaliKelas: {
                type: Type.STRING,
                description:
                  'Paragraf catatan wali kelas siap cetak di raport (2-3 kalimat, wajib menyebut nama panggilan siswa secara natural, personal, dan memotivasi).',
              },
              rekomendasiOrangTua: {
                type: Type.STRING,
                description: 'Saran konkret pendampingan belajar di rumah untuk orang tua/wali dalam 2-3 kalimat.',
              },
            },
            required: [
              'ringkasan',
              'kekuatanUtama',
              'areaPenguatan',
              'strategiMindful',
              'strategiMeaningful',
              'strategiJoyful',
              'catatanWaliKelas',
              'rekomendasiOrangTua',
            ],
          },
        },
      });

      const rawText = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJson(rawText);
      } catch (parseErr) {
        console.error('AI Analyze JSON Parse Error:', parseErr, 'Raw:', rawText);
        res.status(502).json({ error: 'Respons AI tidak dalam format yang diharapkan. Silakan coba lagi.' });
        return;
      }
      res.json(parsed);
    } catch (err: unknown) {
      console.error('AI Analyze Student Error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/generate-deskripsi', async (req, res) => {
    try {
      const { namaSiswa, namaMapel, nilaiAkhir, kktp, fase, cpFase, semester, tujuanPembelajaran } =
        req.body ?? {};
      if (!namaSiswa || !namaMapel || typeof nilaiAkhir !== 'number') {
        res.status(400).json({ error: 'Parameter namaSiswa, namaMapel, dan nilaiAkhir diperlukan.' });
        return;
      }

      const ai = getAiClient();
      const tpText = Array.isArray(tujuanPembelajaran) && tujuanPembelajaran.length > 0
        ? tujuanPembelajaran.map((tp: string, idx: number) => `${idx + 1}. ${tp}`).join('\n')
        : 'Capaian pembelajaran Kurikulum Merdeka SD.';

      const prompt = `Buatkan deskripsi capaian kompetensi raport Kurikulum Merdeka SD (${fase || 'Fase C (Kelas V–VI)'}) pendekatan Pembelajaran Mendalam.
- Nama Siswa: ${namaSiswa}
- Semester: ${semester || 'Semester 1 (Ganjil)'}
- Mata Pelajaran (Intrakurikuler): ${namaMapel}
- Nilai Akhir: ${nilaiAkhir} (KKTP: ${kktp ?? 75})${cpFase ? `\n- Capaian Pembelajaran (CP ${fase || 'Fase C'}): ${cpFase}` : ''}
- Tujuan Pembelajaran:
${tpText}

Tulis 1 paragraf deskripsi singkat (2 kalimat): kalimat pertama mengapresiasi kompetensi tertinggi yang sudah dikuasai secara bermakna, kalimat kedua menjelaskan kompetensi yang masih perlu pendampingan/penguatan secara positif. Gunakan nama panggilan siswa secara natural.`;

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction:
            'Anda adalah wali kelas SD Kelas 5 berpengalaman di Indonesia. Tulis deskripsi capaian kompetensi raport Kurikulum Merdeka yang ringkas, positif, spesifik sesuai Tujuan Pembelajaran, tanpa markdown atau tanda kutip.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              deskripsi: {
                type: Type.STRING,
                description: 'Deskripsi capaian kompetensi siap cetak di raport (2 kalimat ringkas).',
              },
            },
            required: ['deskripsi'],
          },
        },
      });

      const rawText = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJson(rawText);
      } catch (parseErr) {
        console.error('AI Deskripsi JSON Parse Error:', parseErr, 'Raw:', rawText);
        res.status(502).json({ error: 'Respons AI tidak dalam format yang diharapkan. Silakan coba lagi.' });
        return;
      }
      res.json(parsed);
    } catch (err: unknown) {
      console.error('AI Generate Deskripsi Error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/ai/generate-catatan-batch', async (req, res) => {
    try {
      const { students, semesterLabel, tone } = req.body ?? {};
      if (!Array.isArray(students) || students.length === 0) {
        res.status(400).json({ error: 'Daftar data siswa diperlukan untuk menyusun catatan AI.' });
        return;
      }

      const ai = getAiClient();
      const toneGuide =
        tone === 'ringkas_padat'
          ? 'ringkas dan padat (maksimal 2 kalimat)'
          : tone === 'motivasi_mendalam'
          ? 'hangat dengan fokus penguatan karakter Profil Lulusan dan motivasi belajar (3 kalimat)'
          : 'hangat, apresiatif, spesifik sesuai capaian akademik & kehadiran (2-3 kalimat)';

      const studentProfiles = students
        .slice(0, 60)
        .map(
          (st: {
            siswaId: number;
            namaSiswa: string;
            rataNilai: number;
            mapelUnggul: string[];
            mapelPenguatan: string[];
            sakit: number;
            izin: number;
            alpha: number;
            ekstrakurikuler?: string;
            dimensiUnggul?: string;
          }) =>
            `- ID=${st.siswaId} | Nama: ${st.namaSiswa} | Rata-rata: ${st.rataNilai} | Unggul: ${
              st.mapelUnggul?.join(', ') || '-'
            } | Perlu Penguatan: ${st.mapelPenguatan?.join(', ') || 'Semua Tuntas'} | Ekskul: ${
              st.ekstrakurikuler || '-'
            } | Dimensi Menonjol: ${st.dimensiUnggul || '-'} | Absensi: S=${st.sakit}, I=${
              st.izin
            }, A=${st.alpha}`
        )
        .join('\n');

      const prompt = `Buatkan catatan wali kelas raport Kurikulum Merdeka SD Kelas 5 (${
        semesterLabel || 'Semester Aktif'
      }) untuk seluruh siswa berikut dengan gaya bahasa ${toneGuide}.

Ketentuan WAJIB:
1. Setiap catatan HARUS menyebut nama siswa secara natural di dalam kalimat.
2. Sesuaikan isi catatan secara spesifik dengan capaian nilai, mata pelajaran unggul/perlu penguatan, dimensi karakter, ekstrakurikuler, dan absensi (S/I/A) masing-masing siswa.
3. Buat kalimat bervariasi antar siswa agar tidak terasa seperti salin-tempel.

Daftar Siswa:
${studentProfiles}`;

      const response = await generateContentWithRetry(ai, {
        model: 'gemini-3.5-flash-lite',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
          systemInstruction:
            'Anda adalah wali kelas V SD di Indonesia yang sangat peduli pada setiap peserta didik. Tulis catatan raport yang santun, tulus, menyebut nama siswa, tanpa tanda kutip atau markdown.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    siswaId: { type: Type.INTEGER },
                    catatanWaliKelas: { type: Type.STRING },
                  },
                  required: ['siswaId', 'catatanWaliKelas'],
                },
              },
            },
            required: ['items'],
          },
        },
      });

      const rawText = response.text ?? '';
      let parsed: Record<string, unknown>;
      try {
        parsed = parseAiJson(rawText);
      } catch (parseErr) {
        console.error('AI Batch Catatan JSON Parse Error:', parseErr, 'Raw:', rawText);
        res.status(502).json({ error: 'Respons AI tidak dalam format yang diharapkan. Silakan coba lagi.' });
        return;
      }
      res.json(parsed);
    } catch (err: unknown) {
      console.error('AI Batch Catatan Error:', err);
      const { status, message } = formatGeminiError(err);
      res.status(status).json({ error: message });
    }
  });

  app.all('/api/*', (_req, res) => {
    res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const indexHtmlPath = path.join(distPath, 'index.html');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      if (!fs.existsSync(indexHtmlPath)) {
        res.status(503).send('Build produksi belum tersedia. Jalankan npm run build terlebih dahulu.');
        return;
      }
      res.sendFile(indexHtmlPath);
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`RaportKu 5 server berjalan di http://localhost:${PORT}`);
  });
}

const isDirectRun =
  process.env.VERCEL !== '1' &&
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === path.resolve(__filename);

if (isDirectRun) {
  startServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
