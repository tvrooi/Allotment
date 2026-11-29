import { householdsRouter } from '../routes/households.js';
import { paymentPlansRouter } from '../routes/paymentPlans.js';
// The in-browser demo's "server": the real budget routers, mounted like index.ts does,
// plus answers for the few server-only endpoints the app asks about. Runs in a Web Worker
// (see worker.ts and README.md here).
import {
  Router,
  createResponse,
  type ShimRequest,
  type ShimResponse,
  type ShimRouter,
} from './expressShim.js';
import { accountsRouter } from '../routes/accounts.js';
import { categoriesRouter } from '../routes/categories.js';
import { transactionsRouter } from '../routes/transactions.js';
import { budgetRouter } from '../routes/budget.js';
import { payeesRouter } from '../routes/payees.js';
import { rulesRouter } from '../routes/rules.js';
import { tagsRouter, savedViewsRouter } from '../routes/tags.js';
import { reportsRouter } from '../routes/reports.js';
import { exportRouter } from '../routes/export.js';
import { customReportsRouter } from '../routes/customReports.js';
import { dashboardsRouter } from '../routes/dashboards.js';
import { schedulesRouter } from '../routes/schedules.js';
import { goalsRouter } from '../routes/goals.js';
import { paydayRouter } from '../routes/payday.js';
import { forecastRouter } from '../routes/forecast.js';
import { reviewRouter } from '../routes/review.js';
import { investmentsRouter } from '../routes/investments.js';
import { taxRouter } from '../routes/tax.js';
import { receiptsRouter } from '../routes/receipts.js';
import { filesRouter } from '../routes/files.js';
import { prioritiesRouter } from '../routes/priorities.js';
import { guidesRouter } from '../routes/guides.js';
import { currencyRouter } from '../routes/currency.js';
import { DEMO_UP_ACCOUNTS } from '../demo/demoBudget.js';
import { addDaysIso, todayIso } from '../utils/date.js';

/** Answer for anything that needs a real server: bank connections, sign-in. */
const NOT_IN_DEMO = "This isn't available in the demo. Download Allotment to use it.";

const app = Router();

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.get('/auth/status', (_req, res) =>
  res.json({ enabled: false, needsSetup: false, authenticated: true }),
);
app.get('/server/info', (_req, res) => res.json({ mode: 'demo', version: DEMO_VERSION }));
// Household only mode needs the multi-user gateway
app.get('/server/mode', (_req, res) => res.json({ householdOnly: false, available: false }));
app.put('/server/mode', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));

// Bank sync talks to Plaid, SimpleFIN and Enable Banking from a server, so the demo shows it as not set up
app.get('/plaid/status', (_req, res) => res.json({ configured: false, environment: null }));
app.get('/plaid/items', (_req, res) => res.json([]));
app.get('/simplefin/connections', (_req, res) => res.json([]));
// The sample budget came from Up: a pretend connection, last synced a few minutes before the
// demo opened. Syncing, setup and changes still need the app (they fall through to 403 below).
const demoOpenedAt = Date.now();
app.get('/up/connection', (_req, res) => {
  const synced = new Date(demoOpenedAt - 4 * 60_000).toISOString();
  res.json({
    id: 'demo-up',
    syncStatus: 'good',
    syncError: null,
    lastSyncedAt: synced,
    pollIntervalMinutes: 0,
    lastAttemptAt: synced,
    lastCompletedAt: synced,
    nextSyncAt: null,
    accounts: DEMO_UP_ACCOUNTS.map((a) => ({
      upAccountId: `demo-up-${a.accountId}`,
      name: a.name,
      accountType: a.accountType,
      accountId: a.accountId,
      accountName: a.name,
      isEnabled: 1,
      cutoverDate: null,
      cutoverDifference: null,
    })),
  });
});
app.get('/up/review', (_req, res) => res.json({ total: 0, pending: 0, items: [], deleted: [] }));
app.get('/up/round-ups', (_req, res) => res.json({ since: addDaysIso(todayIso(), -91), days: [] }));
app.get('/up/round-up-check', (_req, res) => res.json([]));
app.get('/enable-banking/status', (_req, res) =>
  res.json({
    configured: false,
    applicationId: null,
    applicationName: null,
    environment: null,
    redirectUrl: null,
    insecureRedirect: false,
    connectionCount: 0,
  }),
);
app.get('/enable-banking/connections', (_req, res) => res.json([]));

app.use('/accounts', accountsRouter as unknown as ShimRouter);
app.use('/categories', categoriesRouter as unknown as ShimRouter);
app.use('/transactions', transactionsRouter as unknown as ShimRouter);
app.use('/budget', budgetRouter as unknown as ShimRouter);
app.use('/payees', payeesRouter as unknown as ShimRouter);
app.use('/rules', rulesRouter as unknown as ShimRouter);
app.use('/tags', tagsRouter as unknown as ShimRouter);
app.use('/saved-views', savedViewsRouter as unknown as ShimRouter);
app.use('/reports', reportsRouter as unknown as ShimRouter);
app.use('/export', exportRouter as unknown as ShimRouter);
app.use('/custom-reports', customReportsRouter as unknown as ShimRouter);
app.use('/dashboards', dashboardsRouter as unknown as ShimRouter);
app.use('/households', householdsRouter as unknown as ShimRouter);
app.use('/payment-plans', paymentPlansRouter as unknown as ShimRouter);
app.use('/schedules', schedulesRouter as unknown as ShimRouter);
app.use('/goals', goalsRouter as unknown as ShimRouter);
app.use('/payday', paydayRouter as unknown as ShimRouter);
app.use('/forecast', forecastRouter as unknown as ShimRouter);
app.use('/review', reviewRouter as unknown as ShimRouter);
app.use('/investments', investmentsRouter as unknown as ShimRouter);
// Receipts and Files: the sample budget's files live in the worker's database, and can be opened,
// edited, matched, linked and deleted. Adding a file, the receipt reader (a model on another
// computer or online) and the zip downloads need the app.
const refuse = (_req: ShimRequest, res: ShimResponse) =>
  res.status(403).json({ error: NOT_IN_DEMO });
app.post('/receipts', refuse);
app.put('/receipts/reader', refuse);
app.use('/receipts/reader/models', refuse);
app.use('/receipts/reader/sample', refuse);
app.post('/receipts/:id/read', refuse);
app.use('/receipts', receiptsRouter as unknown as ShimRouter);
app.post('/files', refuse);
app.get('/files/export', refuse);
app.post('/files/:id/text', refuse);
app.use('/files', filesRouter as unknown as ShimRouter);
app.get('/tax/years/:fy/archive', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));
app.use('/tax', taxRouter as unknown as ShimRouter);
app.use('/priorities', prioritiesRouter as unknown as ShimRouter);
app.use('/guides', guidesRouter as unknown as ShimRouter);
// Rates can be typed in, but not downloaded: the demo never talks to another server
app.put('/currency/download', (req, res, next) => {
  const body = req.body as { enabled?: unknown; url?: unknown } | undefined;
  if (body?.enabled === true || body?.url) return res.status(403).json({ error: NOT_IN_DEMO });
  next();
});
app.use('/currency', currencyRouter as unknown as ShimRouter);

// Bill reminders need Home Assistant's notifications (routes/reminders.ts): never in the demo,
// which answers the settings read with "not available" so the recurring form can say so
app.get('/reminders', (_req, res) =>
  res.json({
    available: false,
    viaGateway: false,
    enabled: false,
    service: null,
    showDetails: false,
  }),
);
app.use('/reminders', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));
app.use('/plaid', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));
app.use('/simplefin', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));
app.use('/up', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));
app.use('/enable-banking', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));
app.use('/auth', (_req, res) => res.status(403).json({ error: NOT_IN_DEMO }));

declare const __FLYBUDGET_VERSION__: string;
const DEMO_VERSION = typeof __FLYBUDGET_VERSION__ === 'string' ? __FLYBUDGET_VERSION__ : 'demo';

export interface DemoRequest {
  method: string;
  /** Path after /api, with its query string */
  url: string;
  headers: Record<string, string>;
  body?: string;
}

export interface DemoResponse {
  status: number;
  headers: Record<string, string>;
  /** Text, or a stored file's bytes */
  body?: string | Uint8Array;
}

/** Handles one API request, like the Express app in index.ts would. */
export async function handleRequest(request: DemoRequest): Promise<DemoResponse> {
  const url = new URL(request.url, 'http://demo');
  // Object.fromEntries only defines the object's own properties: a key like "__proto__"
  // can't change its prototype
  const query: Record<string, string | string[]> = Object.fromEntries(
    [...new Set(url.searchParams.keys())].map((key) => {
      const values = url.searchParams.getAll(key);
      return [key, values.length === 1 ? values[0] : values];
    }),
  );
  const headers = Object.fromEntries(
    Object.entries(request.headers).map(([k, v]) => [k.toLowerCase(), v]),
  );
  let body: unknown = {};
  if (request.body) {
    try {
      body = JSON.parse(request.body);
    } catch {
      return json(400, { error: 'Invalid JSON' });
    }
  }
  const req: ShimRequest = {
    method: request.method.toUpperCase(),
    path: url.pathname,
    url: url.pathname + url.search,
    params: {},
    query,
    body,
    headers,
    get: (name) => headers[name.toLowerCase()],
  };
  const res: ShimResponse = createResponse();

  try {
    await app.handle(req, res, () => {
      res.status(404).json({ error: 'Not found' });
    });
  } catch (err) {
    // A malformed %-escape in the path: Express answers 400 too
    if (err instanceof URIError) return json(400, { error: 'Bad request' });
    // Like errorHandler: log the details, send a generic message
    console.error('Demo API error:', err);
    return json(500, { error: 'Something went wrong' });
  }
  return { status: res.statusCode, headers: res.headers, body: res.body };
}

function json(status: number, value: unknown): DemoResponse {
  return {
    status,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(value),
  };
}
