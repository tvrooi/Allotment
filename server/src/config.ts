// Runtime configuration from environment variables.
//
// Allotment runs in three ways:
// - desktop app (Electron): local only, protected by a per-launch secret
// - `npm run dev`: local only, for development
// - server mode (Docker / self-hosted): reachable from other devices, so every
//   request needs a logged-in session (see routes/auth.ts)

/**
 * Multi-user mode (docs/MULTI-USER-PLAN.md): this budget runs behind the gateway, which signs
 * people in and adds this secret to every request it forwards for a signed-in person. The
 * budget then listens on loopback only and accepts the secret instead of its own password.
 */
export const gatewaySecret = process.env.FLYBUDGET_GATEWAY_SECRET || undefined;
/** Header the multi-user gateway adds to requests it forwards for a signed-in person */
export const GATEWAY_HEADER = 'x-flybudget-gateway';
/**
 * Header the gateway adds ONLY on its own internal loopback calls (never on browser-proxied
 * `/api/*` requests, where `gateway/app.ts` strips all `x-flybudget-*` headers). Paired with
 * `GATEWAY_HEADER`, this restricts internal-only budget routes (like partner claim writes).
 */
export const GATEWAY_INTERNAL_HEADER = 'x-flybudget-gateway-internal';
/** The person this budget belongs to (behind the gateway): it routes access tokens by it */
export const gatewayPersonId = /^[0-9a-f]{12}$/.test(process.env.FLYBUDGET_PERSON_ID ?? '')
  ? process.env.FLYBUDGET_PERSON_ID
  : undefined;

/** Self-hosted server: require a password login for everything. */
export const serverMode = process.env.FLYBUDGET_SERVER_MODE === 'true';

/** Address to listen on. Only server mode should listen beyond this machine. */
export const listenHost = process.env.FLYBUDGET_HOST ?? '127.0.0.1';

const LOOPBACK_HOSTS = ['127.0.0.1', '::1', 'localhost'];

/**
 * Why this server must not start, if it would listen beyond this machine with nothing to stop
 * other machines: outside server mode there is no login, and the Host check alone can be
 * passed by any client that sends `Host: localhost`. Server mode (a password) or the desktop
 * app's per-launch API token protect it; otherwise it must listen on loopback only.
 */
export function unprotectedBindError(opts: {
  serverMode: boolean;
  listenHost: string;
  /** The desktop app: every request needs its per-launch API token */
  desktop: boolean;
}): string | null {
  if (opts.serverMode || opts.desktop || LOOPBACK_HOSTS.includes(opts.listenHost.toLowerCase()))
    return null;
  return (
    `FLYBUDGET_HOST=${opts.listenHost} would let anyone on the network read and change this ` +
    'budget without a password. Set FLYBUDGET_SERVER_MODE=true (password login), or leave ' +
    'FLYBUDGET_HOST unset to listen on 127.0.0.1 only.'
  );
}

/**
 * Hostnames (optionally with :port) the server answers to in server mode, e.g.
 * "budget.example.com,192.168.1.20:3001". Empty = any host (login still required).
 */
export const allowedHosts = (process.env.FLYBUDGET_ALLOWED_HOSTS ?? '')
  .split(',')
  .map((h) => h.trim().toLowerCase())
  .filter(Boolean);

/**
 * Express "trust proxy" setting for running behind a reverse proxy (so HTTPS and
 * client IPs are detected correctly), e.g. "loopback" or "1". Unset = no proxy.
 */
export const trustProxy = process.env.FLYBUDGET_TRUST_PROXY;

/**
 * How Allotment is running: the desktop app (Electron passes a per-launch API token),
 * a self-hosted server, or `npm run dev`. Read on load, before Electron clears the token
 * from the environment.
 */
export type AppMode = 'desktop' | 'server' | 'dev';
export const appMode: AppMode = serverMode
  ? 'server'
  : process.env.FLYBUDGET_API_TOKEN
    ? 'desktop'
    : 'dev';
