import {
  bearerToken,
  canCategorise,
  looksLikeAccessToken,
  tokenAllows,
  verifyAccessToken,
} from '../auth/accessTokens.js';
import { assistantActionFor } from '../auth/assistantPolicy.js';
import { finishAssistantAction, logAssistantAction } from '../services/assistantLog.js';

/** Header the MCP endpoint adds to say which tool is asking, for the assistant log */
export const ASSISTANT_TOOL_HEADER = 'x-flybudget-assistant-tool';
const TOOL_NAME = /^[a-z0-9_]{1,64}$/;
import { Router, type Request, type RequestHandler, type Response } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import { timingSafeEqual } from 'crypto';
import {
  GATEWAY_HEADER,
  GATEWAY_INTERNAL_HEADER,
  gatewaySecret,
  serverMode,
} from '../config.js';
import { readCookie } from '../middleware/security.js';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../auth/password.js';
import {
  DEVICE_COOKIE,
  DEVICE_TTL_MS,
  SESSION_COOKIE,
  SESSION_TTL_MS,
  changePassword,
  checkPassword,
  createDeviceToken,
  createSession,
  deleteOtherSessions,
  deleteSession,
  deleteSessionByPublicId,
  isPasswordSet,
  isValidSession,
  listSessions,
  setInitialPassword,
  touchSession,
  verifyDeviceToken,
} from '../auth/sessions.js';
import { checkSetupCode, clearSetupCode, setupCode } from '../auth/setupCode.js';
import { hostKind } from '../auth/hostKind.js';
import { clearResetCode, consumeResetCode, issueResetCode } from '../auth/resetCode.js';
import {
  canNotifyHomeAssistant,
  dismissResetNotification,
  notifyResetCode,
} from '../auth/resetNotify.js';

// Login for server mode (Docker / self-hosted). Modeled on Actual Budget's server:
// the first visitor creates the server password, and everything else requires a
// session. In the desktop app and `npm run dev` these routes report that login is
// disabled, and nothing else changes.

export const authRouter = Router();

const password = z.string().min(MIN_PASSWORD_LENGTH).max(MAX_PASSWORD_LENGTH);

/**
 * Slows password guessing: failed attempts are limited per IP, or per trusted device
 * for browsers that signed in before (see DEVICE_COOKIE), so the owner can't be locked
 * out by someone else behind the same proxy or NAT. Successes don't count.
 */
const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  keyGenerator: (req) => {
    const device = verifyDeviceToken(readCookie(req.headers.cookie, DEVICE_COOKIE));
    return device ? `device:${device}` : `ip:${ipKeyGenerator(req.ip ?? '')}`;
  },
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many attempts. Wait 15 minutes and try again.' },
});

const sessionToken = (req: Request) => readCookie(req.headers.cookie, SESSION_COOKIE);

function startSession(req: Request, res: Response) {
  const { token } = createSession(req.headers['user-agent']);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'strict',
    // Behind an HTTPS reverse proxy (with FLYBUDGET_TRUST_PROXY set), mark it Secure
    secure: req.secure,
    maxAge: SESSION_TTL_MS,
    path: '/',
  });
  trustDevice(req, res);
}

/** Marks this browser as a trusted device (only sent to the login routes). */
function trustDevice(req: Request, res: Response) {
  const device = createDeviceToken();
  if (device) {
    res.cookie(DEVICE_COOKIE, device, {
      httpOnly: true,
      sameSite: 'strict',
      secure: req.secure,
      maxAge: DEVICE_TTL_MS,
      path: '/api/auth',
    });
  }
}

authRouter.get('/status', (req, res) => {
  const needsSetup = serverMode && !isPasswordSet();
  // Make sure a setup code has been printed to the log (e.g. after reset-password)
  if (needsSetup) setupCode();
  res.json({
    enabled: serverMode,
    hostKind: hostKind(),
    needsSetup,
    authenticated: !serverMode || isValidSession(sessionToken(req)),
    // A password exists, so a forgotten one can be reset with a code from the server log
    // (and, on Home Assistant, a notification)
    ...(serverMode && !needsSetup && { canRecover: true, canNotify: canNotifyHomeAssistant() }),
  });
});

authRouter.post('/setup', authRateLimit, async (req, res) => {
  if (!serverMode) return res.status(404).json({ error: 'Not found' });
  const parsed = z
    .object({ password, setupCode: z.string().max(100).optional() })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: `Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`,
    });
  }
  if (isPasswordSet()) return res.status(409).json({ error: 'A password has already been set' });
  if (!checkSetupCode(parsed.data.setupCode)) {
    return res.status(403).json({ error: 'Incorrect setup code' });
  }
  if (!(await setInitialPassword(parsed.data.password))) {
    return res.status(409).json({ error: 'A password has already been set' });
  }
  clearSetupCode();
  startSession(req, res);
  res.status(204).send();
});

authRouter.post('/login', authRateLimit, async (req, res) => {
  if (!serverMode) return res.status(404).json({ error: 'Not found' });
  const parsed = z.object({ password: z.string().max(MAX_PASSWORD_LENGTH) }).safeParse(req.body);
  if (!parsed.success || !(await checkPassword(parsed.data.password))) {
    return res.status(401).json({ error: 'Incorrect password' });
  }
  startSession(req, res);
  res.status(204).send();
});

// Every request counts, so the log and Home Assistant can't be flooded with codes
const forgotRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => `ip:${ipKeyGenerator(req.ip ?? '')}`,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many requests. Wait 15 minutes and try again.' },
});

// Forgot password (single-user server mode). The code goes where only the person running the
// server can read it: the server log, and on Home Assistant a notification. Nothing about it
// is sent back, so reaching this route proves nothing.
authRouter.post('/forgot', forgotRateLimit, (_req, res) => {
  if (!serverMode) return res.status(404).json({ error: 'Not found' });
  if (!isPasswordSet()) return res.status(409).json({ error: 'No password has been set yet' });
  const code = issueResetCode();
  console.log(
    '\nAllotment password reset. Open Allotment in your browser and enter this code (it works once, for 24 hours):\n\n' +
      `    ${code}\n`,
  );
  const canNotify = canNotifyHomeAssistant();
  // Not awaited: a slow Home Assistant must not change how long the answer takes
  if (canNotify)
    void notifyResetCode(code).catch((e) =>
      console.error('The reset code could not be sent to Home Assistant:', (e as Error).message),
    );
  res.status(202).json({ canNotify });
});

authRouter.post('/reset', authRateLimit, async (req, res) => {
  if (!serverMode) return res.status(404).json({ error: 'Not found' });
  const parsed = z.object({ code: z.string().max(100), password }).safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: `Password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`,
    });
  }
  if (!isPasswordSet()) return res.status(409).json({ error: 'No password has been set yet' });
  if (!consumeResetCode(parsed.data.code))
    return res.status(403).json({ error: 'That code is not right or has expired' });
  // Signs every session out and voids access tokens and trusted-device cookies; this browser
  // then gets a fresh session
  await changePassword(parsed.data.password);
  clearResetCode();
  if (canNotifyHomeAssistant()) void dismissResetNotification().catch(() => undefined);
  startSession(req, res);
  res.status(204).send();
});

authRouter.post('/logout', (req, res) => {
  deleteSession(sessionToken(req));
  res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.status(204).send();
});

authRouter.post('/change-password', authRateLimit, async (req, res) => {
  if (!serverMode) return res.status(404).json({ error: 'Not found' });
  const token = sessionToken(req);
  if (!isValidSession(token)) return res.status(401).json({ error: 'Login required' });
  const parsed = z
    .object({ currentPassword: z.string().max(MAX_PASSWORD_LENGTH), newPassword: password })
    .safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      error: `New password must be ${MIN_PASSWORD_LENGTH}-${MAX_PASSWORD_LENGTH} characters`,
    });
  }
  if (!(await checkPassword(parsed.data.currentPassword))) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }
  await changePassword(parsed.data.newPassword, token);
  // The new password voids every device cookie; this browser gets a fresh one
  trustDevice(req, res);
  res.status(204).send();
});

// --- Signed-in devices (Settings → Server) ---
// Each session is named by an opaque public id (see publicSessionId), never by the
// stored hash, so nothing here can be turned back into a login.

/** The caller's session token, or null after answering 404 / 401. */
function signedIn(req: Request, res: Response): string | null {
  if (!serverMode) {
    res.status(404).json({ error: 'Not found' });
    return null;
  }
  const token = sessionToken(req);
  if (!token || !isValidSession(token)) {
    res.status(401).json({ error: 'Login required' });
    return null;
  }
  return token;
}

authRouter.get('/sessions', (req, res) => {
  const token = signedIn(req, res);
  if (token) res.json(listSessions(token));
});

authRouter.post('/sessions/sign-out-others', (req, res) => {
  const token = signedIn(req, res);
  if (token) res.json({ signedOut: deleteOtherSessions(token) });
});

authRouter.delete('/sessions/:id', (req, res) => {
  const token = signedIn(req, res);
  if (!token) return;
  const id = req.params.id;
  if (!/^[0-9a-f]{12}$/.test(id)) return res.status(400).json({ error: 'Invalid session id' });
  const current = listSessions(token).find((s) => s.current)?.id === id;
  if (!deleteSessionByPublicId(id)) return res.status(404).json({ error: 'Not found' });
  if (current) res.clearCookie(SESSION_COOKIE, { path: '/' });
  res.status(204).send();
});

export { GATEWAY_HEADER, GATEWAY_INTERNAL_HEADER };

/** Whether the request carries the gateway's secret (multi-user mode only) */
function fromGateway(req: Request) {
  if (!gatewaySecret) return false;
  const given = Buffer.from(String(req.headers[GATEWAY_HEADER] ?? ''));
  const expected = Buffer.from(gatewaySecret);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** In server mode, every API request except health and login needs a valid session. */
export const requireSession: RequestHandler = (req, res, next) => {
  if (!serverMode || req.path === '/health' || req.path.startsWith('/auth/')) return next();
  // An access token (Settings → Server → Access tokens): reading the budget's own data,
  // plus, for a categorise token, setting past transactions' categories and editing categories
  // (auth/accessTokens.ts). It never stands in for a login. Other
  // bearer tokens (a JWT forwarded by a sign-in proxy) are left alone: the session decides.
  const bearer = bearerToken(req.headers.authorization);
  if (looksLikeAccessToken(bearer)) {
    const token = verifyAccessToken(bearer);
    if (!token) return void res.status(401).json({ error: 'Invalid or expired access token' });
    // Audit decision I-11 (docs/ASSISTANT-ENDPOINTS.md): a token writes only through
    // /api/assistant/do (assistantDispatch marks those, nothing else can), as a row of the policy
    // table, and every such write, allowed or refused, is logged for the owner
    const writes =
      req.method !== 'GET' &&
      req.method !== 'HEAD' &&
      req.path.toLowerCase().replace(/\/+$/, '') !== '/mcp';
    if (writes) {
      // A read-only token reaches no write at all; nothing to log
      if (!canCategorise(token.scope))
        return void res.status(403).json({ error: 'A read-only access token cannot do this' });
      if (!res.locals.viaAssistant)
        return void res.status(403).json({
          error:
            'An access token makes changes only through the assistant endpoint, /api/assistant/do',
        });
      const toolHeader = req.headers[ASSISTANT_TOOL_HEADER];
      const tool = typeof toolHeader === 'string' && TOOL_NAME.test(toolHeader) ? toolHeader : null;
      const decision = assistantActionFor(token.scope, req.method, req.path, req.body);
      const entry = {
        tokenId: token.id,
        scope: token.scope,
        tool,
        method: req.method,
        path: req.path,
      };
      if (!decision || decision.refusal !== undefined) {
        const error =
          decision?.refusal ??
          (token.scope === 'categorise'
            ? 'This access token can only read, set the category of past transactions, and create or edit categories'
            : token.scope === 'organise'
              ? 'An access token cannot make this change'
              : 'A read-only access token cannot do this');
        logAssistantAction({
          ...entry,
          action: decision?.action.name ?? null,
          outcome: 'refused',
          status: 403,
          reason: error,
        });
        return void res.status(403).json({ error });
      }
      const { action } = decision;
      // The write runs the row's check again inside its transaction (assistantGuard,
      // docs/ASSISTANT-PHASE-3.md), on the request as it was checked here
      if (action.check)
        res.locals.assistantPending = {
          action,
          request: { method: req.method, path: req.path, body: structuredClone(req.body) },
        };
      const logId = logAssistantAction({ ...entry, action: action.name, outcome: 'failed' });
      // The route's own refusal, if any, for the log
      let reason: string | null = null;
      const json = res.json.bind(res);
      res.json = (body: unknown) => {
        if (res.statusCode >= 400 && body && typeof body === 'object' && 'error' in body)
          reason = String((body as { error: unknown }).error);
        return json(body);
      };
      res.on('finish', () =>
        finishAssistantAction(
          logId,
          res.statusCode,
          (res.locals.assistantRefusal as string | undefined) ?? reason,
          res.locals.assistantRefusal !== undefined,
        ),
      );
      res.locals.assistantAction = action.name;
    } else if (!tokenAllows(token.scope, req.method, req.path)) {
      return void res.status(403).json({
        error:
          token.scope === 'categorise'
            ? 'This access token can only read, set the category of past transactions, and create or edit categories'
            : 'A read-only access token cannot do this',
      });
    }
    res.locals.accessTokenId = token.id;
    res.locals.accessTokenScope = token.scope;
    return next();
  }
  // The assistant endpoint is for access tokens; the owner makes changes in the app
  if (res.locals.viaAssistant)
    return void res
      .status(403)
      .json({ error: 'The assistant endpoint is for access tokens; the owner uses the app' });
  if (gatewaySecret) {
    if (fromGateway(req)) {
      if (req.headers[GATEWAY_INTERNAL_HEADER] === '1') res.locals.gatewayInternal = true;
      return next();
    }
    return void res.status(401).json({ error: 'Login required' });
  }
  const token = sessionToken(req);
  if (isValidSession(token)) {
    touchSession(token);
    return next();
  }
  res.status(401).json({ error: 'Login required' });
};
