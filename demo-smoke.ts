/**
 * Demo smoke run: signs in as the demo firm's owner, opens every page of the staff app, presses the
 * Pull / Sync / Pull-from-Tally / AI buttons, and reports what broke.
 *
 *   cd auditglidetest
 *   DEMO_PASSWORD='…' npx tsx demo-smoke.ts
 *
 * Env:
 *   BASE_URL         staff app (default http://localhost:5173)
 *   DEMO_EMAIL       default rajesh.sharma@vertexca.example
 *   DEMO_PASSWORD    required; never printed
 *   HEADLESS         default true ("false" to watch)
 *   OUT              output folder (default ./demo-smoke-out): <slug>.png per page, report.json
 *   DEMO_FIRM_NAME   the buttons are only pressed when the signed-in firm's name contains this
 *                    (default "Vertex"). On any other firm they would queue real portal / Tally jobs
 *                    and real AI reads. ALLOW_NON_DEMO=1 overrides.
 *   SKIP_PULLS=1     visit pages only
 *   SKIP_PREVENTION=1  press every button except prevention's Run now
 *   PULL_TIMEOUT_MS  budget per button (default 30000)
 *   NAV_MODE         "spa" (default: in-app navigation, keeps the in-memory token) or "reload"
 *
 * Exit 1 when any page has a 5xx, an uncaught page error, or an error boundary, or a button did not
 * finish. Exit 2 when the run could not start (no password, login failed).
 *
 * How it finds ids: the access token lives only in the app's memory (src/lib/api.ts), so the script reads
 * it off the Authorization header of the app's own requests and calls the same API with it. Where the API
 * gives nothing, it falls back to clicking the first row of the list page.
 */
import { chromium, type Page, type Request, type Response, type Locator } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

declare global {
  interface Window {
    __agToasts?: { t: number; text: string; kind: string }[];
  }
}

// ── settings ──────────────────────────────────────────────────────────────────────────────────────

const BASE_URL = (process.env.BASE_URL ?? 'http://localhost:5173').replace(/\/+$/, '');
const EMAIL = process.env.DEMO_EMAIL ?? 'rajesh.sharma@vertexca.example';
const PASSWORD = process.env.DEMO_PASSWORD ?? '';
const HEADLESS = !/^(0|false|no)$/i.test(process.env.HEADLESS ?? 'true');
const OUT = resolve(process.env.OUT ?? './demo-smoke-out');
const DEMO_FIRM_NAME = process.env.DEMO_FIRM_NAME ?? 'Vertex';
const ALLOW_NON_DEMO = process.env.ALLOW_NON_DEMO === '1';
const SKIP_PULLS = process.env.SKIP_PULLS === '1';
/** SKIP_PREVENTION=1: do not press Run now. It runs synchronously over every GST client and, on a slow
 *  database, holds the connection for minutes, which makes everything checked after it look broken. */
const SKIP_PREVENTION = process.env.SKIP_PREVENTION === '1';
const PULL_BUDGET_MS = Number(process.env.PULL_TIMEOUT_MS ?? 30_000);
const NAV_MODE = process.env.NAV_MODE === 'reload' ? 'reload' : 'spa';
const IDLE_CAP_MS = 15_000;

const MISSING_DATA_PHRASES = [
  'waiting for the portal',
  'Not fetched yet',
  'could not read this ledger',
  'Request an OTP',
  'No data',
];

// ── types ─────────────────────────────────────────────────────────────────────────────────────────

interface ApiErr { method: string; path: string; status: number; body: string }
interface ToastSeen { kind: string; text: string }

interface PageResult {
  slug: string;
  label: string;
  requested: string | null;
  finalPath: string;
  ok: boolean;
  fatal: boolean;
  problems: string[];
  warnings: string[];
  notes: string[];
  apiErrors: ApiErr[];
  consoleErrors: string[];
  pageErrors: string[];
  toasts: ToastSeen[];
  errorBoundary: boolean;
  notFound: boolean;
  missingData: string[];
  screenshot: string | null;
  durationMs: number;
  error: string | null;
}

type PullStatus = 'PASS' | 'FAIL' | 'WARN' | 'SKIP';
interface PullResult {
  name: string;
  slug: string;
  status: PullStatus;
  detail: string;
  seen: string[];
  toasts: ToastSeen[];
  apiErrors: ApiErr[];
  consoleErrors: string[];
  pageErrors: string[];
  screenshot: string | null;
  durationMs: number;
}

interface CaseRow {
  caseId: string;
  clientId: string;
  clientName: string;
  type: string;
  status: string;
  month: string | null;   // YYYY-MM
}

interface Ids {
  branchId: string | null;
  gstr1Current: CaseRow | null;
  gstr1Last: CaseRow | null;
  gstr3bCurrent: CaseRow | null;
  gstr3bLast: CaseRow | null;
  gstClientId: string | null;
  gstClientName: string | null;
  noticeTaskIds: string[];
  preventionRunId: string | null;
  preventionClientId: string | null;
  findingId: string | null;
  docRunId: string | null;
  docTemplateId: string | null;
  invoiceId: string | null;
  invoiceBatchId: string | null;
  leadId: string | null;
  branchDetailId: string | null;
  userId: string | null;
  teamId: string | null;
  complianceTypeId: string | null;
  gstCheckRunId: string | null;
}

// ── small JSON helpers (the API is read as unknown, never as any) ─────────────────────────────────

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function field(v: unknown, ...keys: string[]): unknown {
  let cur: unknown = v;
  for (const k of keys) {
    if (!isObj(cur)) return undefined;
    cur = cur[k];
  }
  return cur;
}
const str = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
/** The array in a response, whether it is the body itself or under one of the usual keys. */
function rows(json: unknown, ...keys: string[]): unknown[] {
  if (Array.isArray(json)) return json;
  for (const k of [...keys, 'data', 'items', 'rows', 'runs']) {
    const x = field(json, k);
    if (Array.isArray(x)) return x;
  }
  return [];
}
function firstStr(v: unknown, keys: string[]): string | null {
  for (const k of keys) {
    const x = str(field(v, k));
    if (x) return x;
  }
  return null;
}
const msg = (e: unknown): string => (e instanceof Error ? e.message : String(e)).split('\n')[0]!.slice(0, 300);
const clip = (s: string, n = 200): string => s.replace(/\s+/g, ' ').trim().slice(0, n);

// ── run state ─────────────────────────────────────────────────────────────────────────────────────

const state = { token: null as string | null, apiBase: null as string | null, firmName: '', isDemo: false };
let current: PageResult | null = null;
let lastRec: PageResult | null = null;
const pages: PageResult[] = [];
const pulls: PullResult[] = [];
const toastLog: { t: number; text: string; kind: string }[] = [];
const inflight = new Map<Request, number>();
let lastActivity = Date.now();
const usedSlugs = new Set<string>();

const TRACKED_TYPES = new Set(['document', 'fetch', 'xhr', 'script', 'stylesheet']);
/** The Tally "this computer first" probe (src/lib/tally-local.ts) and the SSE stream are expected noise. */
const isIgnoredUrl = (u: string): boolean => /localhost:9456|127\.0\.0\.1:9456/.test(u) || u.includes('/notifications/stream');
const isApiUrl = (u: string): boolean => !!state.apiBase && u.startsWith(state.apiBase) && !isIgnoredUrl(u);
const apiPath = (u: string): string => (state.apiBase && u.startsWith(state.apiBase) ? u.slice(state.apiBase.length) : u)
  .replace(/([?&]token=)[^&]+/, '$1…');

function say(line: string): void { console.log(line); }

function uniqueSlug(base: string): string {
  let s = base.replace(/^\/+/, '').replace(/[?#].*$/, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'root';
  if (s.length > 90) s = s.slice(0, 90);
  let out = s;
  for (let i = 2; usedSlugs.has(out); i++) out = `${s}-${i}`;
  usedSlugs.add(out);
  return out;
}

function newRec(slug: string, label: string, requested: string | null): PageResult {
  return {
    slug, label, requested, finalPath: '', ok: true, fatal: false, problems: [], warnings: [], notes: [],
    apiErrors: [], consoleErrors: [], pageErrors: [], toasts: [], errorBoundary: false, notFound: false,
    missingData: [], screenshot: null, durationMs: 0, error: null,
  };
}

// ── browser wiring ────────────────────────────────────────────────────────────────────────────────

function wire(page: Page): void {
  page.on('request', (req: Request) => {
    const auth = req.headers()['authorization'];
    if (auth && auth.startsWith('Bearer ')) state.token = auth.slice(7);
    if (TRACKED_TYPES.has(req.resourceType()) && !isIgnoredUrl(req.url())) {
      inflight.set(req, Date.now());
      lastActivity = Date.now();
    }
  });
  const finished = (req: Request): void => { if (inflight.delete(req)) lastActivity = Date.now(); };
  page.on('requestfinished', finished);
  page.on('requestfailed', (req: Request) => {
    finished(req);
    const target = current ?? lastRec;
    if (!target || !isApiUrl(req.url())) return;
    const why = req.failure()?.errorText ?? 'failed';
    if (/ERR_ABORTED|NS_BINDING_ABORTED/.test(why)) return;   // a navigation cancelled it
    target.apiErrors.push({ method: req.method(), path: apiPath(req.url()), status: 0, body: why });
  });
  page.on('response', (res: Response) => { void onResponse(res); });
  page.on('console', (m) => {
    if (m.type() !== 'error') return;
    const text = m.text();
    const loc = m.location()?.url ?? '';
    if (isIgnoredUrl(text) || isIgnoredUrl(loc)) return;
    (current ?? lastRec)?.consoleErrors.push(clip(text, 300));
  });
  page.on('pageerror', (err: Error) => {
    (current ?? lastRec)?.pageErrors.push(clip(`${err.name}: ${err.message}`, 300));
  });
}

async function onResponse(res: Response): Promise<void> {
  const url = res.url();
  if (!isApiUrl(url) || res.status() < 400) return;
  const target = current ?? lastRec;
  if (!target) return;
  const body = await res.text().catch(() => '');
  target.apiErrors.push({ method: res.request().method(), path: apiPath(url), status: res.status(), body: clip(body, 200) });
}

/** Every toast the app shows, caught as it appears (they vanish after 7 s, too fast to look for later).
 *  The app's toaster is Radix (components/ui/toaster.tsx), whose root is an <li data-swipe-direction>;
 *  the error variant carries the class "destructive". Sonner is matched too in case it is ever mounted. */
// A STRING, not a function: tsx compiles with esbuild's keepNames, which wraps named inner functions in
// __name(...) - a helper that does not exist in the browser, so a serialised function would throw there.
const TOAST_SELECTOR = 'li[data-swipe-direction], li[role="status"], [data-sonner-toast]';
const TOAST_RECORDER_SCRIPT = `(() => {
  var selector = ${JSON.stringify(TOAST_SELECTOR)};
  var store = [];
  window.__agToasts = store;
  var seen = new WeakSet();
  function grab(el) {
    if (seen.has(el)) return;
    seen.add(el);
    setTimeout(function () {
      var cls = el.getAttribute('class') || '';
      var kind = (/destructive/.test(cls) || el.getAttribute('data-type') === 'error') ? 'error' : (/warning/.test(cls) ? 'warning' : 'info');
      var raw = el.innerText || el.textContent || '';
      var text = raw.split('\\n').map(function (s) { return s.trim(); }).filter(Boolean).join(' · ');
      store.push({ t: Date.now(), text: text.slice(0, 400), kind: kind });
    }, 150);
  }
  new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      muts[i].addedNodes.forEach(function (node) {
        if (!(node instanceof Element)) return;
        if (node.matches(selector)) grab(node);
        node.querySelectorAll(selector).forEach(grab);
      });
    }
  }).observe(document, { childList: true, subtree: true });
})();`;

async function drainToasts(page: Page): Promise<void> {
  const got = await page.evaluate(() => (window.__agToasts ?? []).splice(0)).catch(() => [] as { t: number; text: string; kind: string }[]);
  for (const t of got) {
    toastLog.push(t);
    (current ?? lastRec)?.toasts.push({ kind: t.kind, text: t.text });
  }
}

async function waitForToast(page: Page, re: RegExp, since: number, timeoutMs: number): Promise<{ text: string; kind: string } | null> {
  const end = Date.now() + timeoutMs;
  for (;;) {
    await drainToasts(page);
    const hit = toastLog.find((t) => t.t >= since && re.test(t.text));
    if (hit) return hit;
    if (Date.now() > end) return null;
    await page.waitForTimeout(300);
  }
}

/** Quiet = no document/script/fetch/xhr request open for `quietMs`. Playwright's own "networkidle" never
 *  fires here because the notifications SSE stream stays open for good. */
async function waitIdle(page: Page, capMs = IDLE_CAP_MS, quietMs = 800): Promise<boolean> {
  const start = Date.now();
  await page.waitForLoadState('domcontentloaded', { timeout: capMs }).catch(() => undefined);
  while (Date.now() - start < capMs) {
    const now = Date.now();
    for (const [req, at] of inflight) if (now - at > 20_000) inflight.delete(req);   // a long poll, not loading
    if (inflight.size === 0 && now - lastActivity >= quietMs) return true;
    await page.waitForTimeout(100);
  }
  return false;
}

/** The attendance check-in ("Skip for now"), the punch-out reminder ("Dismiss"), and anything else that
 *  opens by itself. Returns the titles it closed. */
async function dismissModals(page: Page): Promise<string[]> {
  const closed: string[] = [];
  for (let i = 0; i < 4; i++) {
    const dlg = page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible').first();
    if (!(await dlg.isVisible().catch(() => false))) break;
    const title = clip((await dlg.locator('h2, [id*="title"]').first().textContent({ timeout: 1000 }).catch(() => '')) ?? '', 80) || 'a dialog';
    const btn = dlg.getByRole('button', { name: /^(Skip for now|Dismiss|Not now|Maybe later|Later|Got it|No thanks|Close)$/i }).first();
    if (await btn.isVisible().catch(() => false)) await btn.click({ timeout: 3000 }).catch(() => undefined);
    else await page.keyboard.press('Escape').catch(() => undefined);
    closed.push(title);
    await page.waitForTimeout(500);
  }
  return closed;
}

/** In-app navigation: wouter follows history, so pushState + popstate moves the app without a reload,
 *  which keeps the in-memory token and avoids an /auth/refresh per page. Falls back to a real load. */
async function nav(page: Page, path: string): Promise<void> {
  const target = new URL(path, `${BASE_URL}/`);
  const rel = target.pathname + target.search;
  const onApp = page.url().startsWith(BASE_URL);
  if (NAV_MODE === 'spa' && onApp) {
    const alive = await page.evaluate((p) => {
      const root = document.getElementById('root');
      if (!root || root.childElementCount === 0) return false;
      window.history.pushState(null, '', p);
      window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
      return true;
    }, rel).catch(() => false);
    if (alive) return;
  }
  await page.goto(target.href, { waitUntil: 'domcontentloaded', timeout: 30_000 });
}

async function inspect(page: Page, rec: PageResult): Promise<void> {
  const info = await page.evaluate((phrases) => {
    const text = document.body?.innerText ?? '';
    const lower = text.toLowerCase();
    const missing: string[] = [];
    for (const p of phrases) {
      const n = lower.split(p.toLowerCase()).length - 1;
      if (n > 0) missing.push(n > 1 ? `${p} (x${n})` : p);
    }
    const buttons = Array.from(document.querySelectorAll('button')).map((b) => b.textContent ?? '');
    const boundary = text.includes('Something went wrong') && buttons.some((b) => b.includes('Go to Home'));
    const otherCrash = !boundary && text.includes('Something went wrong');
    const notFound = text.includes('Page not found') && !!document.querySelector('[data-testid="button-go-home"]');
    const root = document.getElementById('root');
    const blank = !!root && root.childElementCount === 0;
    return { missing, boundary, otherCrash, notFound, blank, path: location.pathname + location.search };
  }, MISSING_DATA_PHRASES);
  rec.finalPath = info.path;
  rec.missingData = info.missing;
  rec.errorBoundary = info.boundary || info.blank;
  rec.notFound = info.notFound;
  if (info.blank) rec.notes.push('The app root rendered nothing (white screen)');
  if (info.otherCrash) rec.warnings.push('"Something went wrong" is shown on the page');
}

async function screenshot(page: Page, slug: string): Promise<string | null> {
  const file = join(OUT, `${slug}.png`);
  try {
    await page.screenshot({ path: file, fullPage: true, timeout: 15_000 });
    return file;
  } catch {
    try { await page.screenshot({ path: file, timeout: 10_000 }); return file; } catch { return null; }
  }
}

/** One page (or one tab / step of a page): do `action`, let it settle, record everything. */
async function step(page: Page, slugBase: string, label: string, requested: string | null, action: () => Promise<void>): Promise<PageResult> {
  const rec = newRec(uniqueSlug(slugBase), label, requested);
  current = rec;
  const t0 = Date.now();
  try {
    await action();
    if (!(await waitIdle(page))) rec.warnings.push(`Network did not go quiet within ${IDLE_CAP_MS / 1000} s`);
    await page.waitForTimeout(400);
    const closed = await dismissModals(page);
    if (closed.length) {
      rec.notes.push(`Closed on arrival: ${closed.join(', ')}`);
      await waitIdle(page, 5000);
    }
    await inspect(page, rec);
    if (requested) {
      const want = new URL(requested, `${BASE_URL}/`).pathname.replace(/\/+$/, '');
      const got = rec.finalPath.replace(/[?#].*$/, '').replace(/\/+$/, '');
      if (want !== got) rec.warnings.push(`Asked for ${want}, ended on ${rec.finalPath}`);
    }
  } catch (e) {
    rec.error = msg(e);
  }
  await drainToasts(page);
  rec.screenshot = await screenshot(page, rec.slug);
  rec.durationMs = Date.now() - t0;
  current = null;
  lastRec = rec;
  pages.push(rec);
  const quick = [
    rec.apiErrors.length ? `${rec.apiErrors.length} api err` : '',
    rec.pageErrors.length ? `${rec.pageErrors.length} page err` : '',
    rec.errorBoundary ? 'ERROR BOUNDARY' : '',
    rec.error ? `script: ${rec.error}` : '',
  ].filter(Boolean).join(', ');
  say(`  ${label}${quick ? `  -> ${quick}` : ''}`);
  return rec;
}

const visit = (page: Page, path: string, slug?: string, label?: string): Promise<PageResult> =>
  step(page, slug ?? path, label ?? path, path, () => nav(page, path));

// ── API, with the app's own token ─────────────────────────────────────────────────────────────────

async function refreshToken(page: Page): Promise<void> {
  const before = state.token;
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
  const end = Date.now() + 15_000;
  while (state.token === before && Date.now() < end) await page.waitForTimeout(200);
  await waitIdle(page, 8000);
  await dismissModals(page);
}

async function api(page: Page, method: string, path: string, body?: unknown): Promise<{ status: number; json: unknown }> {
  for (let attempt = 0; attempt < 2; attempt++) {
    if (!state.apiBase || !state.token) throw new Error('No API token captured from the app yet');
    const res = await fetch(state.apiBase + path, {
      method,
      headers: {
        Authorization: `Bearer ${state.token}`,
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    if (res.status === 401 && attempt === 0) { await refreshToken(page); continue; }
    let json: unknown = null;
    try { json = text ? JSON.parse(text) : null; } catch { json = text; }
    return { status: res.status, json };
  }
  throw new Error('unreachable');
}

async function apiJson(page: Page, path: string): Promise<unknown> {
  try {
    const r = await api(page, 'GET', path);
    return r.status < 400 ? r.json : null;
  } catch { return null; }
}

// ── finding real ids ──────────────────────────────────────────────────────────────────────────────

const ym = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const isoDay = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const MONTHS3 = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const NOW = new Date();
const CUR_MONTH = ym(NOW);
const LAST_MONTH = ym(new Date(NOW.getFullYear(), NOW.getMonth() - 1, 1));

// Same tests the app uses (GstFilingPanel.isGstr1Subtype, Gstr3bSummaryCard.isGstr3bSubtype).
const isGstr1 = (name: string): boolean => name.toLowerCase().replace(/[\s-]/g, '') === 'gstr1';
const isGstr3b = (name: string): boolean => name.toLowerCase().replace(/[\s\-/&]/g, '').includes('3b');

function caseMonth(c: unknown): string | null {
  const ps = str(field(c, 'periodStart'));
  if (ps) {
    const d = new Date(ps);
    if (!Number.isNaN(d.getTime())) {
      const mid = new Date(d.getTime() + 12 * 3600_000);   // a month start stored as IST midnight in UTC
      return `${mid.getUTCFullYear()}-${String(mid.getUTCMonth() + 1).padStart(2, '0')}`;
    }
  }
  const label = str(field(c, 'periodLabel'));
  const m = label?.match(/^([A-Za-z]{3})[a-z]*\.?\s+(\d{4})$/);
  if (m) {
    const i = MONTHS3.indexOf(m[1]!.toLowerCase());
    if (i >= 0) return `${m[2]}-${String(i + 1).padStart(2, '0')}`;
  }
  return null;
}

function toCase(c: unknown): CaseRow | null {
  const caseId = str(field(c, 'caseId'));
  if (!caseId) return null;
  return {
    caseId,
    clientId: str(field(c, 'clientId')) ?? '',
    clientName: str(field(c, 'clientName')) ?? '',
    type: str(field(c, 'complianceTypeName')) ?? '',
    status: str(field(c, 'status')) ?? '',
    month: caseMonth(c),
  };
}

const FILED_STATUSES = /closed|verified/i;
function pickMonth(list: CaseRow[], month: string, preferClient: string | null, preferFiled: boolean): CaseRow | null {
  const inMonth = list.filter((c) => c.month === month);
  const score = (c: CaseRow): number =>
    (preferClient && c.clientId === preferClient ? 2 : 0) + (FILED_STATUSES.test(c.status) === preferFiled ? 1 : 0);
  return inMonth.sort((a, b) => score(b) - score(a))[0] ?? null;
}
function latestBefore(list: CaseRow[], month: string, preferClient: string | null): CaseRow | null {
  const older = list.filter((c) => c.month && c.month < month).sort((a, b) => (b.month ?? '').localeCompare(a.month ?? ''));
  if (!older.length) return null;
  const top = older[0]!.month;
  return older.find((c) => c.month === top && c.clientId === preferClient) ?? older[0]!;
}

async function fetchCases(page: Page, branchId: string): Promise<CaseRow[]> {
  const from = isoDay(new Date(NOW.getFullYear(), NOW.getMonth() - 1, 1));
  const to = isoDay(new Date(NOW.getFullYear(), NOW.getMonth() + 2, 0));
  const out: CaseRow[] = [];
  for (const window of [`&deadlineFrom=${from}&deadlineTo=${to}`, '']) {
    for (let p = 1; p <= 6; p++) {
      const json = await apiJson(page, `/cases?branchId=${branchId}&limit=100&page=${p}${window}`);
      const batch = rows(json).map(toCase).filter((c): c is CaseRow => !!c);
      out.push(...batch);
      const total = num(field(json, 'total')) ?? 0;
      if (batch.length < 100 || p * 100 >= total) break;
    }
    if (out.some((c) => isGstr1(c.type))) break;
  }
  return out;
}

async function discover(page: Page): Promise<Ids> {
  const ids: Ids = {
    branchId: null, gstr1Current: null, gstr1Last: null, gstr3bCurrent: null, gstr3bLast: null,
    gstClientId: null, gstClientName: null, noticeTaskIds: [], preventionRunId: null, preventionClientId: null,
    findingId: null, docRunId: null, docTemplateId: null, invoiceId: null, invoiceBatchId: null, leadId: null,
    branchDetailId: null, userId: null, teamId: null, complianceTypeId: null, gstCheckRunId: null,
  };

  // Branch: the one the app has active, then every other branch the user has.
  const active = await page.evaluate(() => { try { return localStorage.getItem('activeBranchId'); } catch { return null; } }).catch(() => null);
  const myBranches = rows(await apiJson(page, '/users/me/branches')).map((b) => firstStr(b, ['branchId', 'branchid'])).filter((x): x is string => !!x);
  const branchOrder = [...new Set([active, ...myBranches].filter((x): x is string => !!x))];
  ids.branchId = branchOrder[0] ?? null;

  // GST cases: GSTR-1 and GSTR-3B for this month and the last filed month.
  for (const b of branchOrder) {
    const cases = await fetchCases(page, b);
    const g1 = cases.filter((c) => isGstr1(c.type));
    const g3 = cases.filter((c) => isGstr3b(c.type));
    if (!g1.length && !g3.length) continue;
    ids.branchId = b;
    ids.gstr1Current = pickMonth(g1, CUR_MONTH, null, false);
    const client = ids.gstr1Current?.clientId ?? null;
    ids.gstr1Last = pickMonth(g1, LAST_MONTH, client, true) ?? latestBefore(g1, CUR_MONTH, client);
    const c2 = client ?? ids.gstr1Last?.clientId ?? null;
    ids.gstr3bCurrent = pickMonth(g3, CUR_MONTH, c2, false);
    ids.gstr3bLast = pickMonth(g3, LAST_MONTH, c2, true) ?? latestBefore(g3, CUR_MONTH, c2);
    const any = ids.gstr1Current ?? ids.gstr1Last ?? ids.gstr3bCurrent ?? ids.gstr3bLast;
    ids.gstClientId = any?.clientId || null;
    ids.gstClientName = any?.clientName || null;
    break;
  }
  if (!ids.gstClientId && ids.branchId) {
    const clients = rows(await apiJson(page, `/clients?branchId=${ids.branchId}&limit=50`));
    const withGst = clients.find((c) => !!str(field(c, 'gstn'))) ?? clients[0];
    ids.gstClientId = firstStr(withGst, ['clientId', 'clientid']);
    ids.gstClientName = firstStr(withGst, ['name']);
  }

  // Notice tasks: my open ones, then any task raised on a notice.
  const todo = rows(await apiJson(page, '/notice-tasks/todo'), 'items').map((t) => str(field(t, 'taskId')));
  const notices = rows(await apiJson(page, '/notices?reviewStatus=all&pageSize=100'), 'items').map((n) => str(field(n, 'noticeTaskId')));
  ids.noticeTaskIds = [...new Set([...todo, ...notices].filter((x): x is string => !!x))];

  // Notice prevention: a run, one client in it, and a finding (a mismatch if there is one).
  const runs = rows(await apiJson(page, '/prevention/runs'), 'runs');
  for (const r of runs.slice(0, 4)) {
    const runId = str(field(r, 'runId'));
    if (!runId) continue;
    const findings = rows(await apiJson(page, `/prevention/runs/${runId}/findings`), 'findings');
    if (!findings.length) { ids.preventionRunId ??= runId; continue; }
    const f = findings.find((x) => field(x, 'status') === 'mismatch') ?? findings[0];
    ids.preventionRunId = runId;
    ids.preventionClientId = str(field(f, 'clientId'));
    ids.findingId = str(field(f, 'findingId'));
    break;
  }

  ids.docRunId = firstStr(rows(await apiJson(page, '/document-request-runs'))[0], ['runId']);
  ids.docTemplateId = firstStr(rows(await apiJson(page, '/document-request-templates'))[0], ['templateId']);
  ids.invoiceId = firstStr(rows(await apiJson(page, '/invoices?limit=5'))[0], ['invoiceId']);
  ids.invoiceBatchId = firstStr(rows(await apiJson(page, '/invoice-batches'))[0], ['batchId']);
  if (ids.branchId) ids.leadId = firstStr(rows(await apiJson(page, `/leads?branchId=${ids.branchId}&limit=5`), 'rows')[0], ['leadid', 'leadId']);
  ids.branchDetailId = firstStr(rows(await apiJson(page, '/branches'), 'branches')[0], ['branchid', 'branchId']);
  ids.userId = firstStr(rows(await apiJson(page, '/users'), 'users')[0], ['userid', 'userId']);
  ids.teamId = firstStr(rows(await apiJson(page, '/teams'), 'teams')[0], ['teamId', 'teamid']);
  ids.complianceTypeId = firstStr(rows(await apiJson(page, `/compliance${ids.branchId ? `?branchId=${ids.branchId}` : ''}`))[0], ['complianceTypeId', 'compliancetypeid']);
  if (ids.gstClientId) ids.gstCheckRunId = firstStr(rows(await apiJson(page, `/gst-investigation/checks/runs?clientId=${ids.gstClientId}&limit=5`), 'runs')[0], ['id']);
  return ids;
}

/** Fallback when the API gave no id: open the list page and take its first link / first row. */
async function firstFromList(page: Page, listPath: string, re: RegExp): Promise<string | null> {
  try {
    await nav(page, listPath);
    await waitIdle(page);
    await dismissModals(page);
    const hrefs = await page.locator('a[href]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''));
    const hit = hrefs.find((h) => re.test(h));
    if (hit) return new URL(hit, `${BASE_URL}/`).pathname;
    const row = page.locator('tbody tr').first();
    if (await row.isVisible().catch(() => false)) {
      await row.click({ timeout: 5000 });
      await page.waitForURL((u) => re.test(u.pathname), { timeout: 8000 }).catch(() => undefined);
      const p = new URL(page.url()).pathname;
      if (re.test(p)) return p;
    }
  } catch { /* nothing found */ }
  return null;
}

// ── the page list (from src/App.tsx) ──────────────────────────────────────────────────────────────

const STATIC_PAGES: string[] = [
  // Filing
  '/dashboard', '/todo', '/work-allocation', '/verify-queue', '/gst-ledgers',
  // Reconciliation
  '/purchase-reco', '/ims', '/einvoice-reco', '/prevention-mismatches', '/itc-position', '/sales-reco', '/gstr1a', '/carry-forward',
  // Notices & prevention
  '/notice-prevention', '/notices',
  // Clients & billing
  '/clients', '/document-requests', '/document-requests/templates/new', '/annual-lists', '/payments',
  '/invoices', '/invoices/new', '/invoices/batches', '/invoices/batches/new',
  // Firm
  '/reports', '/reports/compliance', '/reports/firm', '/reports/client', '/reports/user', '/reports/payment',
  '/reports/team-leader', '/reports/time-revenue', '/reports/performance', '/reports/end-of-period',
  '/team-attendance', '/closed-cases', '/performance', '/visitor-log', '/leads',
  // Me
  '/my-clients', '/my-leaves', '/my-attendance', '/timesheets',
  // Settings and every settings page App.tsx routes
  '/settings', '/cases', '/compliance', '/compliance/new', '/branches', '/branches/new', '/users', '/users/invite', '/teams',
  '/attendance-settings', '/leave-management', '/visitor-log-purposes', '/client-ownership-settings',
  '/notification-preferences', '/plan', '/document-categories', '/timesheet-settings', '/payment-settings',
  '/invoice-settings', '/gst-filing-settings', '/tally-settings', '/notices-plan', '/notice-otp-email', '/practice-plan',
  // Misc
  '/notifications', '/firm-referral', '/feedback/mine', '/change-password',
];

// ── the sweep ─────────────────────────────────────────────────────────────────────────────────────

async function clickTabs(page: Page, prefix: string, labelPrefix: string): Promise<void> {
  const tabs = page.getByRole('tablist').first().getByRole('tab');
  const names = (await tabs.allTextContents().catch(() => [] as string[])).map((t) => t.trim()).filter(Boolean);
  if (!names.length) { (lastRec ?? current)?.warnings.push('No tabs found to click'); return; }
  for (const name of names) {
    await step(page, `${prefix}-tab-${name}`, `${labelPrefix} › tab "${name}"`, null, async () => {
      await page.getByRole('tablist').first().getByRole('tab', { name, exact: true }).click({ timeout: 8000 });
    });
  }
}

const INVESTIGATION_STEPS = ['Read', 'Rebuild', 'Investigate', 'Working papers', 'Draft reply'];
const stepButton = (page: Page, label: string): Locator =>
  page.getByRole('button', { name: new RegExp(`^(\\d\\s*)?${label}$`) }).first();

async function leaveReadIfAsked(page: Page): Promise<void> {
  const cont = page.getByRole('alertdialog').getByRole('button', { name: /Continue anyway/ });
  if (await cont.isVisible().catch(() => false)) await cont.click().catch(() => undefined);
}

async function sweepInvestigation(page: Page, taskIds: string[]): Promise<void> {
  for (const taskId of taskIds.slice(0, 4)) {
    const path = `/notice-tasks/${taskId}/investigation`;
    const rec = await visit(page, path, 'notice-investigation-1-read', `${path} › step 1 "Read"`);
    if (!(await stepButton(page, 'Rebuild').isVisible().catch(() => false))) {
      rec.warnings.push('The five-step bar is not shown for this task (no client / no tax period?)');
      continue;
    }
    for (let i = 1; i < INVESTIGATION_STEPS.length; i++) {
      const label = INVESTIGATION_STEPS[i]!;
      await step(page, `notice-investigation-${i + 1}-${label}`, `${path} › step ${i + 1} "${label}"`, null, async () => {
        await stepButton(page, label).click({ timeout: 8000 });
        await page.waitForTimeout(300);
        await leaveReadIfAsked(page);
      });
    }
    return;
  }
}

async function sweep(page: Page, ids: Ids): Promise<void> {
  say('\nPages');
  for (const p of STATIC_PAGES) await visit(page, p);

  const casePages: [CaseRow | null, string][] = [
    [ids.gstr1Current, 'gstr1-current'], [ids.gstr1Last, 'gstr1-last-filed'],
    [ids.gstr3bCurrent, 'gstr3b-current'], [ids.gstr3bLast, 'gstr3b-last-filed'],
  ];
  for (const [c, tag] of casePages) {
    if (!c) { say(`  (no ${tag} case found)`); continue; }
    const desc = `${c.clientName} · ${c.type} · ${c.month ?? '?'} · ${c.status}`;
    const r = await visit(page, `/cases/${c.caseId}`, `case-detail-${tag}`, `/cases/:id (${tag}: ${desc})`);
    r.notes.push(desc);
    const sub = tag.startsWith('gstr1') ? 'gstr1' : 'gstr3b';
    const w = await visit(page, `/cases/${c.caseId}/${sub}`, `case-${tag}-workspace`, `/cases/:id/${sub} (${tag}: ${desc})`);
    w.notes.push(desc);
  }

  // Client detail, every tab.
  let clientPath = ids.gstClientId ? `/clients/${ids.gstClientId}` : await firstFromList(page, '/clients', /^\/clients\/[^/]+$/);
  if (clientPath) {
    const clientId = clientPath.split('/')[2]!;
    ids.gstClientId ??= clientId;
    await visit(page, clientPath, 'client-detail', `/clients/:id (${ids.gstClientName ?? clientId})`);
    await clickTabs(page, 'client-detail', '/clients/:id');
    await visit(page, `/clients/${clientId}/gst-checks/new`, 'client-gst-check-new');
    if (ids.gstCheckRunId) await visit(page, `/clients/${clientId}/gst-checks/${ids.gstCheckRunId}`, 'client-gst-check-view');
    await visit(page, `/gst-ledgers/${clientId}`, 'gst-ledgers-client');
    await visit(page, `/ims/${clientId}`, 'ims-client');
  } else {
    say('  (no client found)');
  }

  // Notice prevention: a run's client page and a finding.
  if (ids.preventionRunId && ids.preventionClientId) {
    await visit(page, `/notice-prevention/run/${ids.preventionRunId}/client/${ids.preventionClientId}`, 'notice-prevention-run-client');
  } else say('  (no prevention run with findings found)');
  if (ids.findingId) await visit(page, `/notice-prevention/finding/${ids.findingId}`, 'notice-prevention-finding');

  // Notice task and its investigation.
  if (ids.noticeTaskIds.length) {
    await visit(page, `/notice-tasks/${ids.noticeTaskIds[0]}`, 'notice-task');
    await sweepInvestigation(page, ids.noticeTaskIds);
  } else say('  (no notice task found)');

  // The rest of the parameterised routes.
  const dyn: [string | null, (id: string) => string, string, string, RegExp][] = [
    [ids.docRunId, (id) => `/document-requests/runs/${id}`, 'document-request-run', '/document-requests', /^\/document-requests\/runs\/[^/]+$/],
    [ids.docTemplateId, (id) => `/document-requests/templates/${id}/edit`, 'document-request-template-edit', '/document-requests', /^\/document-requests\/templates\/[^/]+\/edit$/],
    [ids.invoiceId, (id) => `/invoices/${id}`, 'invoice-detail', '/invoices', /^\/invoices\/(?!new|batches)[^/]+$/],
    [ids.invoiceId, (id) => `/invoices/${id}/edit`, 'invoice-edit', '', /$^/],
    [ids.invoiceBatchId, (id) => `/invoices/batches/${id}`, 'invoice-batch', '/invoices/batches', /^\/invoices\/batches\/(?!new)[^/]+$/],
    [ids.leadId, (id) => `/leads/${id}`, 'lead-detail', '/leads', /^\/leads\/[^/]+$/],
    [ids.branchDetailId, (id) => `/branches/${id}`, 'branch-detail', '/branches', /^\/branches\/(?!new)[^/]+$/],
    [ids.userId, (id) => `/users/${id}`, 'user-detail', '/users', /^\/users\/(?!invite)[^/]+$/],
    [ids.teamId, (id) => `/teams/${id}`, 'team-detail', '/teams', /^\/teams\/[^/]+$/],
    [ids.complianceTypeId, (id) => `/compliance/${id}`, 'compliance-detail', '/compliance', /^\/compliance\/(?!new)[^/]+$/],
  ];
  for (const [id, build, slug, listPath, re] of dyn) {
    let path = id ? build(id) : null;
    if (!path && listPath) path = await firstFromList(page, listPath, re);
    if (!path) { say(`  (no id for ${slug})`); continue; }
    await visit(page, path, slug);
  }
}

// ── the buttons ───────────────────────────────────────────────────────────────────────────────────

async function runPull(page: Page, name: string, slug: string, fn: (pr: PullResult) => Promise<void>): Promise<void> {
  const rec = newRec(uniqueSlug(`pull-${slug}`), `Pull: ${name}`, null);
  current = rec;
  const pr: PullResult = {
    name, slug: rec.slug, status: 'FAIL', detail: '', seen: [], toasts: [], apiErrors: [], consoleErrors: [], pageErrors: [],
    screenshot: null, durationMs: 0,
  };
  const t0 = Date.now();
  say(`\n▶ ${name}`);
  try {
    await fn(pr);
  } catch (e) {
    pr.status = 'FAIL';
    pr.detail = `${pr.detail ? `${pr.detail} · ` : ''}Script error: ${msg(e)}`;
  }
  await drainToasts(page);
  pr.screenshot = await screenshot(page, rec.slug);
  current = null;
  lastRec = rec;
  pr.toasts = rec.toasts;
  pr.apiErrors = rec.apiErrors;
  pr.consoleErrors = rec.consoleErrors;
  pr.pageErrors = rec.pageErrors;
  pr.durationMs = Date.now() - t0;
  pulls.push(pr);
  for (const s of pr.seen) say(`    · ${s}`);
  say(`  ${pr.status}  ${pr.detail}`);
}

const done = (pr: PullResult, status: PullStatus, detail: string): void => { pr.status = status; pr.detail = detail; };

async function open(page: Page, path: string): Promise<void> {
  await nav(page, path);
  await waitIdle(page);
  await page.waitForTimeout(300);
  await dismissModals(page);
}

async function visibleText(loc: Locator): Promise<string> {
  return clip((await loc.first().innerText({ timeout: 2000 }).catch(() => '')) ?? '', 300);
}

/** Ask the server whether this client's portal jobs have finished. */
async function waitReturnsJobs(page: Page, pr: PullResult, clientId: string, since: number, deadline: number): Promise<{ finished: boolean; ok: boolean; last: string }> {
  let last = '';
  let sawWork = false;
  while (Date.now() < deadline) {
    const r = await api(page, 'GET', `/portal-connector/activity?kind=returns&clientIds=${clientId}&windowMinutes=10`).catch(() => null);
    if (r && r.status < 400) {
      const j = r.json;
      const busy = field(j, 'busy') === true;
      const total = num(field(j, 'total')) ?? 0;
      const doneN = num(field(j, 'done')) ?? 0;
      const empty = num(field(j, 'empty')) ?? 0;
      const failed = num(field(j, 'failed')) ?? 0;
      const offline = field(j, 'pcOffline') === true;
      last = `busy=${busy} total=${total} done=${doneN} empty=${empty} failed=${failed}${offline ? ' pcOffline' : ''}`;
      // The window also holds earlier pulls, so "not busy" only counts once this pull has been seen running,
      // the sweep is newer than the press, or long enough has passed for the demo PC (3-5 s) to have finished.
      const startedAt = str(field(j, 'startedAt'));
      const fresh = !!startedAt && Date.parse(startedAt) >= since - 10_000;
      if (busy) sawWork = true;
      if (offline) return { finished: true, ok: false, last };
      if (!busy && total > 0 && (sawWork || fresh || Date.now() - since > 8000)) {
        return { finished: true, ok: failed === 0 && doneN + empty > 0, last };
      }
    } else if (r) {
      last = `activity endpoint answered ${r.status}`;
    }
    await page.waitForTimeout(2000);
  }
  pr.seen.push(`Last job state: ${last || 'nothing reported'}`);
  return { finished: false, ok: false, last };
}

async function noticeTotal(page: Page): Promise<number | null> {
  return num(field(await apiJson(page, '/notices?reviewStatus=all&pageSize=1'), 'total'));
}

/** (a) Notices → Pull now → pick 2 clients → wait for the jobs → 2 new notices per client. */
async function pullNotices(page: Page, pr: PullResult): Promise<void> {
  const before = await noticeTotal(page);
  pr.seen.push(`Notices on file before: ${before ?? 'unknown'}`);
  await open(page, '/notices');
  const pullBtn = page.getByRole('button', { name: /Pull now/ }).first();
  if (!(await pullBtn.isVisible().catch(() => false))) {
    const setup = await page.getByRole('button', { name: /Set up the connector/ }).isVisible().catch(() => false);
    return done(pr, 'FAIL', setup ? 'No "Pull now": the page offers "Set up the connector" (no active office PC on this firm).' : 'No "Pull now" button on /notices.');
  }
  await pullBtn.click();
  const dlg = page.getByRole('dialog').filter({ hasText: 'Pull notices - select clients' });
  await dlg.waitFor({ state: 'visible', timeout: 10_000 });
  pr.seen.push('Client picker opened');
  await page.waitForTimeout(1500);   // readiness badges load after the list
  let boxes = dlg.locator('label').filter({ hasText: /Ready/ }).getByRole('checkbox');
  if ((await boxes.count()) < 2) boxes = dlg.locator('label').getByRole('checkbox');
  const names: string[] = [];
  const n = await boxes.count();
  for (let i = 0; i < n && names.length < 2; i++) {
    const b = boxes.nth(i);
    if (!(await b.isEnabled().catch(() => false))) continue;
    await b.click();
    names.push(clip(await b.locator('xpath=ancestor::label[1]').innerText().catch(() => '?'), 60));
  }
  if (!names.length) return done(pr, 'FAIL', 'The picker had no client that could be ticked.');
  pr.seen.push(`Picked: ${names.join(' | ')}`);
  const go = dlg.getByRole('button', { name: /^Pull for \d+ clients?$/ });
  const respP = page.waitForResponse((r) => r.request().method() === 'POST' && /\/portal-connector\/pull(\?|$)/.test(r.url()), { timeout: 15_000 });
  const since = Date.now();
  await go.click();
  const resp = await respP;
  const body: unknown = await resp.json().catch(() => null);
  if (resp.status() >= 400) return done(pr, 'FAIL', `POST /portal-connector/pull answered ${resp.status()}: ${clip(JSON.stringify(body), 200)}`);
  const jobIds = rows(body, 'jobs').map((j) => str(field(j, 'jobId'))).filter((x): x is string => !!x);
  const skipped = rows(body, 'skipped').map((s) => `${str(field(s, 'clientId')) ?? '?'}: ${str(field(s, 'reason')) ?? '?'}`);
  pr.seen.push(`Server queued ${jobIds.length} job(s)${skipped.length ? `, skipped ${skipped.join(', ')}` : ''}`);
  const t = await waitForToast(page, /Pulling \d+ client|Couldn.t start the pull/, since, 8000);
  if (t) pr.seen.push(`Toast: ${t.text}`);
  if (!jobIds.length) return done(pr, 'FAIL', 'No job was queued.');

  const deadline = since + PULL_BUDGET_MS;
  let statuses: string[] = [];
  let finished = false;
  while (Date.now() < deadline) {
    const st = await api(page, 'GET', '/portal-connector/pull-status').catch(() => null);
    const mine = rows(st?.json, 'jobs').filter((j) => jobIds.includes(str(field(j, 'jobId')) ?? ''));
    statuses = mine.map((j) => `${str(field(j, 'status'))}${num(field(j, 'resultCount')) !== null ? `(${num(field(j, 'resultCount'))})` : ''}${str(field(j, 'error')) ? ` "${clip(str(field(j, 'error')) ?? '', 80)}"` : ''}`);
    if (mine.length === jobIds.length && mine.every((j) => /^(done|failed|canceled)$/.test(str(field(j, 'status')) ?? ''))) { finished = true; break; }
    await page.waitForTimeout(1500);
  }
  pr.seen.push(`Jobs: ${statuses.join(', ') || 'not listed by /portal-connector/pull-status'}`);
  const activity = page.getByRole('dialog').filter({ hasText: 'Pull activity' });
  await page.waitForTimeout(2500);   // let the dialog's own poll catch up before reading it
  if (await activity.isVisible().catch(() => false)) {
    const summary = (await activity.innerText().catch(() => '')).match(/\d+ (?:of \d+ )?clients?[^\n]*in progress/);
    pr.seen.push(`Pull activity dialog: "${summary?.[0] ?? clip(await activity.innerText().catch(() => ''), 160)}"`);
    await activity.getByRole('button', { name: 'Close' }).last().click().catch(() => page.keyboard.press('Escape'));
  } else pr.seen.push('The Pull activity dialog was not open');
  const after = await noticeTotal(page);
  const delta = before !== null && after !== null ? after - before : null;
  pr.seen.push(`Notices on file after: ${after ?? 'unknown'} (${delta === null ? '?' : `+${delta}`})`);
  await page.reload({ waitUntil: 'domcontentloaded' }).catch(() => undefined);
  await waitIdle(page);
  await dismissModals(page);
  const allDone = finished && statuses.every((s) => s.startsWith('done'));
  if (!finished) return done(pr, 'FAIL', `Jobs did not finish within ${PULL_BUDGET_MS / 1000} s.`);
  if (!allDone) return done(pr, 'FAIL', 'A job ended failed or cancelled.');
  if (delta === null) return done(pr, 'WARN', 'Jobs finished; could not count notices before/after.');
  if (delta < 2) return done(pr, 'FAIL', `Jobs finished but only ${delta} new notice(s) arrived (expected 2 per client).`);
  done(pr, 'PASS', `${jobIds.length} job(s) done, +${delta} notices (expected ${2 * jobIds.length}).`);
}

/** (b) GSTR-1 workspace → Upload step → Pull from Tally → "Tally data received". */
async function pullTally(page: Page, pr: PullResult, c: CaseRow): Promise<void> {
  pr.seen.push(`Case: ${c.clientName} · ${c.type} · ${c.month ?? '?'} · ${c.status}`);
  await open(page, `/cases/${c.caseId}/gstr1`);
  const upload = page.locator('ol > li > button').filter({ hasText: 'Upload' }).first();
  if (await upload.isEnabled().catch(() => false)) { await upload.click(); await waitIdle(page, 8000); }
  const btn = page.getByRole('button', { name: /Pull from Tally|Reading…/ }).first();
  if (!(await btn.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false))) {
    return done(pr, 'FAIL', 'No "Pull from Tally" button on the Upload step.');
  }
  const box = btn.locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]');
  if (!(await btn.isEnabled().catch(() => false))) {
    return done(pr, 'FAIL', `"Pull from Tally" is disabled. Line under it: "${await visibleText(box.locator('p'))}"`);
  }
  const since = Date.now();
  await btn.click();
  pr.seen.push('Pressed Pull from Tally');
  let hit = await waitForToast(page, /Tally data received|Couldn.t read Tally|Couldn.t start|Already running/, since, PULL_BUDGET_MS);
  if (hit && /Already running/.test(hit.text)) {
    pr.seen.push(`Toast: ${hit.text}`);
    hit = await waitForToast(page, /Tally data received|Couldn.t read Tally/, since, Math.max(1000, since + PULL_BUDGET_MS - Date.now()));
  }
  pr.seen.push(`Line under the button: "${await visibleText(box.locator('p'))}"`);
  if (!hit) return done(pr, 'FAIL', `No "Tally data received" toast within ${PULL_BUDGET_MS / 1000} s.`);
  pr.seen.push(`Toast: ${hit.text}`);
  if (/Tally data received/.test(hit.text)) done(pr, 'PASS', hit.text);
  else done(pr, 'FAIL', hit.text);
}

/** (c) IMS client → Sync (or "Read them now") → the job finishes. */
async function pullIms(page: Page, pr: PullResult, clientId: string): Promise<void> {
  await open(page, `/ims/${clientId}`);
  const btn = page.getByRole('button', { name: /^(Sync|Read them now)$/ }).first();
  if (!(await btn.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false))) {
    return done(pr, 'FAIL', 'No "Sync" / "Read them now" button on the IMS client page.');
  }
  if (!(await btn.isEnabled().catch(() => false))) return done(pr, 'FAIL', '"Sync" is disabled (the page wants a code first?).');
  const respP = page.waitForResponse((r) => r.request().method() === 'POST' && /\/ims\/sync(\?|$)/.test(r.url()), { timeout: 15_000 });
  const since = Date.now();
  await btn.click();
  const resp = await respP;
  const body: unknown = await resp.json().catch(() => null);
  const first = rows(body, 'results')[0];
  const syncState = str(field(first, 'state')) ?? '?';
  pr.seen.push(`POST /ims/sync → ${resp.status()} state=${syncState}${str(field(first, 'detail')) ? ` "${clip(str(field(first, 'detail')) ?? '', 120)}"` : ''}`);
  const t = await waitForToast(page, /Pulling IMS data|Nothing could be asked for|Couldn.t start the pull/, since, 8000);
  if (t) pr.seen.push(`Toast: ${t.text}`);
  if (resp.status() >= 400 || (t && t.kind === 'error')) return done(pr, 'FAIL', t?.text ?? `Sync answered ${resp.status()}`);
  if (syncState === 'fetched') return done(pr, 'PASS', 'Fetched in the same request.');
  if (syncState !== 'queued') return done(pr, 'FAIL', `Nothing was queued (state ${syncState}).`);
  const reload = page.waitForResponse((r) => r.request().method() === 'GET' && r.url().endsWith(`/ims/${clientId}`), { timeout: PULL_BUDGET_MS }).catch(() => null);
  const res = await waitReturnsJobs(page, pr, clientId, since, since + PULL_BUDGET_MS);
  pr.seen.push(`Jobs: ${res.last}`);
  const reloaded = await Promise.race([reload, page.waitForTimeout(6000).then(() => null)]);
  pr.seen.push(reloaded ? 'The screen re-read its records after the data landed' : 'No re-read of the screen was seen after the data landed');
  if (!res.finished) return done(pr, 'FAIL', `IMS job did not finish within ${PULL_BUDGET_MS / 1000} s.`);
  if (!res.ok) return done(pr, 'FAIL', `IMS job finished badly: ${res.last}`);
  done(pr, 'PASS', `IMS job done (${res.last}).`);
}

/** (d) GST Ledgers client → Sync → the jobs finish → the bar says "Finished". */
async function pullLedgers(page: Page, pr: PullResult, clientId: string): Promise<void> {
  await open(page, `/gst-ledgers/${clientId}`);
  const btn = page.getByRole('button', { name: 'Sync', exact: true }).first();
  if (!(await btn.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false))) {
    return done(pr, 'FAIL', 'No "Sync" button on the GST Ledgers client page.');
  }
  const respP = page.waitForResponse((r) => r.request().method() === 'POST' && /\/gst-ledgers\/client\/[^/]+\/sync/.test(r.url()), { timeout: 20_000 });
  const since = Date.now();
  await btn.click();
  const resp = await respP;
  pr.seen.push(`POST …/sync → ${resp.status()}`);
  const t = await waitForToast(page, /Read from the portal|Couldn.t read the portal/, since, 10_000);
  if (t) pr.seen.push(`Toast: ${t.text}`);
  if (resp.status() >= 400 || (t && t.kind === 'error')) return done(pr, 'FAIL', t?.text ?? `Sync answered ${resp.status()}`);
  const res = await waitReturnsJobs(page, pr, clientId, since, since + PULL_BUDGET_MS);
  pr.seen.push(`Jobs: ${res.last}`);
  const bar = page.getByText(/^(Pulling ledgers|Finished · |Nothing read yet|Nothing was pulled|\d+ ledgers? waiting)/).first();
  let line = '';
  const end = Math.min(Date.now() + 8000, since + PULL_BUDGET_MS + 8000);
  while (Date.now() < end) {
    line = await visibleText(bar);
    if (/^Finished/.test(line)) break;
    await page.waitForTimeout(800);
  }
  pr.seen.push(`Status bar: "${line || 'not shown'}"`);
  if (!res.finished) return done(pr, 'FAIL', `Ledger jobs did not finish within ${PULL_BUDGET_MS / 1000} s.`);
  if (!res.ok) return done(pr, 'FAIL', `Ledger jobs finished badly: ${res.last}`);
  if (line && !/^Finished/.test(line)) return done(pr, 'WARN', `Jobs done, but the bar still says "${line}".`);
  done(pr, 'PASS', `Ledger jobs done (${res.last}).`);
}

/** (e1) Investigation → "Read the notice (AI)" → pick files → "Notice read". */
async function readNotice(page: Page, pr: PullResult, taskIds: string[]): Promise<string | null> {
  let chosen: { taskId: string; reread: boolean } | null = null;
  const tried: string[] = [];
  for (const pass of [false, true]) {   // first a task never read, then one with a read left
    for (const taskId of taskIds.slice(0, 8)) {
      await open(page, `/notice-tasks/${taskId}/investigation`);
      const b = page.getByRole('button', { name: /Read the notice \(AI\)|Re-read notice/ }).first();
      if (!(await b.waitFor({ state: 'visible', timeout: 8000 }).then(() => true).catch(() => false))) { tried.push(`${taskId.slice(0, 8)}: no Read button`); continue; }
      const label = clip(await b.innerText().catch(() => ''), 40);
      const enabled = await b.isEnabled().catch(() => false);
      if (!pass) tried.push(`${taskId.slice(0, 8)}: "${label}"${enabled ? '' : ' (disabled)'}`);
      if (!enabled) continue;
      const reread = /Re-read/.test(label);
      if (!pass && reread) continue;
      chosen = { taskId, reread };
      break;
    }
    if (chosen) break;
  }
  pr.seen.push(`Tasks looked at: ${tried.join('; ') || 'none'}`);
  if (!chosen) { done(pr, 'FAIL', 'No notice task with an AI read left (or no Read button at all).'); return null; }
  pr.seen.push(`Task ${chosen.taskId}${chosen.reread ? ' (re-read)' : ''}`);
  const since = Date.now();
  await page.getByRole('button', { name: /Read the notice \(AI\)|Re-read notice/ }).first().click();
  if (chosen.reread) await page.getByRole('alertdialog').getByRole('button', { name: 'Read it again' }).click({ timeout: 5000 });
  const picker = page.getByRole('dialog').filter({ hasText: 'Which files are the notice?' });
  await picker.waitFor({ state: 'visible', timeout: 10_000 });
  const go = picker.getByRole('button', { name: /^Read \d* ?files?$/ });
  // isEnabled() answers at once; the picker loads its file list first, so poll until the button enables.
  let ready = false;
  for (const until = Date.now() + 15_000; Date.now() < until && !ready;) {
    ready = await go.isEnabled().catch(() => false);
    if (!ready) await page.waitForTimeout(500);
  }
  if (!ready) {
    const why = await visibleText(picker);
    await page.keyboard.press('Escape').catch(() => undefined);
    done(pr, 'FAIL', `No readable file to read: "${why}"`);
    return chosen.taskId;
  }
  pr.seen.push(`Picker: ${clip(await go.innerText().catch(() => ''), 40)}`);
  await go.click();
  const hit = await waitForToast(page, /Notice read|Couldn.t read the notice|Read failed/, since, PULL_BUDGET_MS);
  await waitIdle(page, 8000);
  if (!hit) { done(pr, 'FAIL', `No result toast within ${PULL_BUDGET_MS / 1000} s.`); return chosen.taskId; }
  pr.seen.push(`Toast: ${hit.text}`);
  const issues = await page.getByText(/^Issue \d+/).count().catch(() => 0);
  pr.seen.push(`Issue cards on the page: ${issues}`);
  if (/^Notice read/.test(hit.text)) done(pr, 'PASS', hit.text);
  else done(pr, 'FAIL', hit.text);
  return chosen.taskId;
}

/** (e2) AI prefill. No screen calls aiPrefillInvestigationApi today, so look for a button on every step,
 *  and when there is none, call the endpoint the way the app would (demo firm only: it costs nothing there). */
async function aiPrefill(page: Page, pr: PullResult, taskId: string | null): Promise<void> {
  if (!taskId) return done(pr, 'SKIP', 'No notice task to try it on.');
  await open(page, `/notice-tasks/${taskId}/investigation`);
  for (const label of INVESTIGATION_STEPS) {
    await stepButton(page, label).click({ timeout: 5000 }).catch(() => undefined);
    await page.waitForTimeout(300);
    await leaveReadIfAsked(page);
    await waitIdle(page, 6000);
    const b = page.getByRole('button', { name: /prefill/i }).first();
    if (await b.isVisible().catch(() => false)) {
      pr.seen.push(`Found "${clip(await b.innerText().catch(() => ''), 40)}" on step "${label}"`);
      const since = Date.now();
      const respP = page.waitForResponse((r) => /ai-prefill/.test(r.url()), { timeout: PULL_BUDGET_MS }).catch(() => null);
      await b.click();
      const resp = await respP;
      const t = await waitForToast(page, /./, since, 3000);
      if (t) pr.seen.push(`Toast: ${t.text}`);
      if (!resp) return done(pr, 'FAIL', 'Pressed, but no ai-prefill request answered.');
      return done(pr, resp.status() < 400 ? 'PASS' : 'FAIL', `ai-prefill answered ${resp.status()}`);
    }
  }
  pr.seen.push('No button with "prefill" in its name on any of the five steps (the UI never calls aiPrefillInvestigationApi)');
  const r = await api(page, 'POST', '/gst-investigation/investigation/ai-prefill', { taskId });
  const reasons = rows(field(r.json, 'reasons')).length;
  const amount = field(r.json, 'allegedAmount');
  pr.seen.push(`Direct POST /gst-investigation/investigation/ai-prefill → ${r.status}: ${clip(JSON.stringify(r.json), 200)}`);
  if (r.status >= 400) return done(pr, 'FAIL', `No button in the UI, and the endpoint answered ${r.status}.`);
  done(pr, 'WARN', `No button in the UI; the endpoint itself answered (reasons=${reasons}, allegedAmount=${String(amount)}).`);
}

/** (f) Notice Prevention → Run now (the newest month the picker offers) → "Checked …". */
async function runPrevention(page: Page, pr: PullResult): Promise<void> {
  await open(page, '/notice-prevention');
  const btn = page.getByRole('button', { name: 'Run now' }).first();
  if (!(await btn.waitFor({ state: 'visible', timeout: 15_000 }).then(() => true).catch(() => false))) {
    return done(pr, 'FAIL', 'No "Run now" button.');
  }
  const boxes = (await page.getByRole('combobox').allInnerTexts().catch(() => [] as string[])).map((t) => t.trim());
  const month = boxes.find((t) => /^[A-Z][a-z]+ \d{4}$/.test(t)) ?? boxes.join(' / ') ?? '?';
  pr.seen.push(`Month picked by default: ${month} (the picker starts at last month; the current month is not offered)`);
  if (!(await btn.isEnabled().catch(() => false))) return done(pr, 'FAIL', '"Run now" is disabled.');
  const since = Date.now();
  await btn.click();
  const hit = await waitForToast(page, /^Checked |Couldn.t check|Run failed/, since, PULL_BUDGET_MS);
  await waitIdle(page, 8000);
  if (!hit) return done(pr, 'FAIL', `No result within ${PULL_BUDGET_MS / 1000} s.`);
  pr.seen.push(`Toast: ${hit.text}`);
  const waiting = await page.getByText(/Waiting/).count().catch(() => 0);
  if (waiting) pr.seen.push(`"Waiting" appears ${waiting} time(s) on the results`);
  if (/^Checked /.test(hit.text)) done(pr, 'PASS', hit.text);
  else done(pr, 'FAIL', hit.text);
}

/** (g) Client → GST Checks → New GST check → pick a check → Run check → a result. */
async function runGstCheck(page: Page, pr: PullResult, clientId: string): Promise<void> {
  await open(page, `/clients/${clientId}?tab=gstchecks`);
  const start = page.getByRole('button', { name: /New GST check|Run the first check/ }).first();
  if (await start.isVisible().catch(() => false)) {
    await start.click();
    await page.waitForURL(/\/gst-checks\/new/, { timeout: 10_000 }).catch(() => undefined);
    await waitIdle(page, 8000);
  } else {
    pr.seen.push('No "New GST check" on the GST Checks tab; opening the page directly');
    await open(page, `/clients/${clientId}/gst-checks/new`);
  }
  // GstCheckRunner: <label>Check</label> followed by the popover's trigger button, whose text is
  // "Loading checks…", then "Choose a check…", then the picked check's name.
  const chooser = page.locator('label').filter({ hasText: /^Check$/ }).locator('xpath=following-sibling::button[1]').first();
  if (!(await chooser.waitFor({ state: 'visible', timeout: 10_000 }).then(() => true).catch(() => false))) {
    return done(pr, 'FAIL', 'The "Choose a check…" picker is not on the New GST check page.');
  }
  const end = Date.now() + 10_000;
  while (Date.now() < end && /Loading checks/.test(await chooser.innerText().catch(() => ''))) await page.waitForTimeout(300);
  const run = page.getByRole('button', { name: /^(Run check|Running…)$/ }).first();
  let picked = '';
  for (let i = 0; i < 6 && !picked; i++) {
    await chooser.click({ timeout: 5000 });
    const options = page.getByRole('option');
    await options.first().waitFor({ state: 'visible', timeout: 8000 });
    const count = await options.count();
    let idx = -1;
    for (let k = i; k < count; k++) {
      const text = await options.nth(k).innerText().catch(() => '');
      if (!/needs file/i.test(text)) { idx = k; break; }
    }
    if (idx < 0) { await page.keyboard.press('Escape'); break; }
    const label = clip(await options.nth(idx).innerText().catch(() => ''), 80);
    await options.nth(idx).click();
    await page.waitForTimeout(1200);   // readiness is asked for after a pick
    if (await run.isEnabled().catch(() => false)) picked = label;
    else pr.seen.push(`"${label}": Run check stays disabled`);
  }
  if (!picked) return done(pr, 'FAIL', 'Could not find a check that can be run without a file.');
  pr.seen.push(`Check: ${picked}`);
  const since = Date.now();
  await run.click();
  const result = page.getByText('3 · Result').first();
  if (!(await result.waitFor({ state: 'visible', timeout: PULL_BUDGET_MS }).then(() => true).catch(() => false))) {
    const t = await waitForToast(page, /Couldn.t run the check/, since, 500);
    return done(pr, 'FAIL', t ? t.text : `No result within ${PULL_BUDGET_MS / 1000} s.`);
  }
  const card = result.locator('xpath=ancestor::div[contains(@class,"rounded-2xl")][1]');
  let text = await visibleText(card);
  while (/about a minute|on its way|arrives/i.test(text) && Date.now() < since + PULL_BUDGET_MS) {
    await page.waitForTimeout(1500);
    text = await visibleText(card);
  }
  pr.seen.push(`Result: "${text}"`);
  if (/about a minute|on its way|arrives/i.test(text)) return done(pr, 'FAIL', 'Result still waiting for the portal data at the end of the budget.');
  done(pr, 'PASS', 'Result shown.');
}

async function pressButtons(page: Page, ids: Ids): Promise<void> {
  say('\nButtons');
  if (SKIP_PULLS) { say('  SKIP_PULLS=1: not pressing anything'); return; }
  if (!state.isDemo && !ALLOW_NON_DEMO) {
    const why = `Signed-in firm "${state.firmName}" does not contain "${DEMO_FIRM_NAME}"; buttons not pressed (they would queue real jobs). Set ALLOW_NON_DEMO=1 to override.`;
    say(`  ${why}`);
    for (const name of ['Notices pull', 'Pull from Tally', 'IMS sync', 'GST Ledgers sync', 'Investigation Read (AI)', 'Investigation AI prefill', 'Notice prevention run', 'GST check']) {
      pulls.push({ name, slug: '', status: 'SKIP', detail: why, seen: [], toasts: [], apiErrors: [], consoleErrors: [], pageErrors: [], screenshot: null, durationMs: 0 });
    }
    return;
  }
  const gstClient = ids.gstClientId;
  const skip = (name: string, why: string): void => {
    pulls.push({ name, slug: '', status: 'FAIL', detail: why, seen: [], toasts: [], apiErrors: [], consoleErrors: [], pageErrors: [], screenshot: null, durationMs: 0 });
    say(`\n▶ ${name}\n  FAIL  ${why}`);
  };

  await runPull(page, 'Notices pull (2 clients)', 'notices', (pr) => pullNotices(page, pr));

  const tallyCase = ids.gstr1Current ?? ids.gstr1Last;
  if (tallyCase) await runPull(page, 'Pull from Tally (GSTR-1 workspace)', 'tally', (pr) => pullTally(page, pr, tallyCase));
  else skip('Pull from Tally (GSTR-1 workspace)', 'No GSTR-1 case found to open.');

  if (gstClient) {
    await runPull(page, 'IMS sync (one client)', 'ims', (pr) => pullIms(page, pr, gstClient));
    await runPull(page, 'GST Ledgers sync (one client)', 'ledgers', (pr) => pullLedgers(page, pr, gstClient));
  } else {
    skip('IMS sync (one client)', 'No GST client found.');
    skip('GST Ledgers sync (one client)', 'No GST client found.');
  }

  let readTask: string | null = null;
  if (ids.noticeTaskIds.length) {
    await runPull(page, 'Investigation: Read the notice (AI)', 'investigation-read', async (pr) => { readTask = await readNotice(page, pr, ids.noticeTaskIds); });
    await runPull(page, 'Investigation: AI prefill', 'investigation-prefill', (pr) => aiPrefill(page, pr, readTask ?? ids.noticeTaskIds[0] ?? null));
  } else {
    skip('Investigation: Read the notice (AI)', 'No notice task found.');
    skip('Investigation: AI prefill', 'No notice task found.');
  }

  if (SKIP_PREVENTION) {
    pulls.push({ name: 'Notice prevention: Run now', slug: '', status: 'SKIP', detail: 'SKIP_PREVENTION=1', seen: [], toasts: [], apiErrors: [], consoleErrors: [], pageErrors: [], screenshot: null, durationMs: 0 });
    say('\n▶ Notice prevention: Run now\n  SKIP  SKIP_PREVENTION=1');
  } else {
    await runPull(page, 'Notice prevention: Run now', 'prevention-run', (pr) => runPrevention(page, pr));
  }

  if (gstClient) await runPull(page, 'Client GST Checks: run one check', 'gst-check', (pr) => runGstCheck(page, pr, gstClient));
  else skip('Client GST Checks: run one check', 'No GST client found.');
}

// ── report ────────────────────────────────────────────────────────────────────────────────────────

function classify(rec: PageResult): void {
  const p: string[] = [];
  const w = [...rec.warnings];
  const real = rec.apiErrors.filter((e) => e.status !== 401);
  const e401 = rec.apiErrors.length - real.length;
  for (const e of real) p.push(`API ${e.status || 'network'} ${e.method} ${e.path}${e.body ? ` - ${e.body}` : ''}`);
  if (e401) w.push(`${e401} request(s) got 401 (usually the token refresh)`);
  for (const e of rec.pageErrors) p.push(`Uncaught: ${e}`);
  for (const e of rec.consoleErrors) p.push(`Console: ${e}`);
  for (const t of rec.toasts.filter((x) => x.kind === 'error')) p.push(`Error toast: ${t.text}`);
  if (rec.errorBoundary) p.push('Error boundary ("Something went wrong") or blank screen');
  if (rec.notFound) p.push('404 page');
  if (rec.error) p.push(`Could not finish the visit: ${rec.error}`);
  if (rec.missingData.length) w.push(`Missing-data text: ${rec.missingData.join(', ')}`);
  rec.problems = p;
  rec.warnings = w;
  rec.ok = p.length === 0;
  rec.fatal = real.some((e) => e.status >= 500) || rec.pageErrors.length > 0 || rec.errorBoundary;
}

async function main(): Promise<void> {
  if (!PASSWORD) {
    console.error('DEMO_PASSWORD is not set. Run:  DEMO_PASSWORD=… npx tsx demo-smoke.ts');
    process.exit(2);
  }
  mkdirSync(OUT, { recursive: true });
  const startedAt = new Date().toISOString();
  say(`Demo smoke · ${BASE_URL} · ${EMAIL} · out ${OUT}`);

  const browser = await chromium.launch({ headless: HEADLESS });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript({ content: TOAST_RECORDER_SCRIPT });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  wire(page);

  let ids: Ids | null = null;
  let fatalStart: string | null = null;
  try {
    // Login, the way fixtures/global-setup.ts does it.
    await page.goto(`${BASE_URL}/login`, { waitUntil: 'domcontentloaded' });
    await page.fill('[data-testid="input-email"]', EMAIL);
    await page.fill('[data-testid="input-password"]', PASSWORD);
    const loginP = page.waitForResponse((r) => r.request().method() === 'POST' && r.url().includes('/auth/login'), { timeout: 30_000 });
    await page.click('[data-testid="button-submit-login"]');
    const loginRes = await loginP;
    const loginJson: unknown = await loginRes.json().catch(() => null);
    if (loginRes.status() >= 400) throw new Error(`Login answered ${loginRes.status()}: ${clip(str(field(loginJson, 'message')) ?? '', 160)}`);
    state.apiBase = loginRes.url().replace(/\/auth\/login.*$/, '');
    state.token = str(field(loginJson, 'accessToken')) ?? state.token;
    state.firmName = str(field(loginJson, 'user', 'firmName')) ?? str(field(loginJson, 'firmName')) ?? '';
    state.isDemo = !!state.firmName && state.firmName.toLowerCase().includes(DEMO_FIRM_NAME.toLowerCase());
    await page.waitForURL((u) => !/\/login$/.test(u.pathname), { timeout: 30_000 });
    if (/change-password|set-password|first-login/.test(page.url())) throw new Error('This user must change the password first; log in once by hand.');
    say(`Signed in · firm "${state.firmName || '?'}"${state.isDemo ? ' (demo)' : ''} · API ${state.apiBase}`);
    await waitIdle(page);
    await page.waitForTimeout(1000);
    const closed = await dismissModals(page);
    if (closed.length) say(`Closed on arrival: ${closed.join(', ')}`);

    ids = await discover(page);
    say('\nIds found');
    const show = (c: CaseRow | null): string => (c ? `${c.caseId} (${c.clientName} · ${c.type} · ${c.month} · ${c.status})` : 'none');
    say(`  branch ${ids.branchId ?? 'none'} · this month ${CUR_MONTH} · last month ${LAST_MONTH}`);
    say(`  GSTR-1 current ${show(ids.gstr1Current)}`);
    say(`  GSTR-1 last    ${show(ids.gstr1Last)}`);
    say(`  GSTR-3B current ${show(ids.gstr3bCurrent)}`);
    say(`  GSTR-3B last    ${show(ids.gstr3bLast)}`);
    say(`  GST client ${ids.gstClientId ?? 'none'} (${ids.gstClientName ?? ''}) · notice tasks ${ids.noticeTaskIds.length} · prevention run ${ids.preventionRunId ?? 'none'} · finding ${ids.findingId ?? 'none'}`);
  } catch (e) {
    fatalStart = msg(e);
    console.error(`Could not start: ${fatalStart}`);
  }

  if (ids && !fatalStart) {
    try { await sweep(page, ids); } catch (e) { say(`Page sweep stopped early: ${msg(e)}`); }
    try { await pressButtons(page, ids); } catch (e) { say(`Button run stopped early: ${msg(e)}`); }
  }
  await browser.close().catch(() => undefined);

  for (const r of pages) classify(r);
  const fatalPages = pages.filter((r) => r.fatal);
  const failedPulls = pulls.filter((p) => p.status === 'FAIL');
  const report = {
    startedAt, finishedAt: new Date().toISOString(), baseUrl: BASE_URL, email: EMAIL, firm: state.firmName, isDemo: state.isDemo,
    apiBase: state.apiBase, fatalStart, ids,
    summary: {
      pages: pages.length, pagesOk: pages.filter((r) => r.ok).length, pagesWithProblems: pages.filter((r) => !r.ok).length,
      fatalPages: fatalPages.map((r) => r.label),
      pulls: pulls.map((p) => `${p.status} ${p.name}`),
    },
    pages, pulls,
  };
  writeFileSync(join(OUT, 'report.json'), JSON.stringify(report, null, 2));

  say('\n════════ Pages ════════');
  for (const r of pages) {
    const tag = r.fatal ? 'FATAL' : r.ok ? (r.warnings.length ? 'ok* ' : 'OK   ') : 'PROB ';
    say(`${tag} ${r.label}${r.finalPath && r.requested && !r.label.startsWith(r.finalPath) ? `  [${r.finalPath}]` : ''}`);
    for (const p of r.problems.slice(0, 6)) say(`        ✗ ${p}`);
    if (r.problems.length > 6) say(`        … ${r.problems.length - 6} more`);
    for (const w of r.warnings) say(`        ~ ${w}`);
  }
  say('\n════════ Buttons ════════');
  for (const p of pulls) {
    say(`${p.status.padEnd(4)} ${p.name} - ${p.detail}`);
    for (const s of p.seen) say(`        · ${s}`);
    for (const e of p.apiErrors.filter((x) => x.status !== 401)) say(`        ✗ API ${e.status} ${e.method} ${e.path} ${e.body}`);
    for (const e of p.pageErrors) say(`        ✗ Uncaught: ${e}`);
  }
  say(`\n${pages.filter((r) => r.ok).length}/${pages.length} pages clean · ${fatalPages.length} fatal · buttons ${pulls.filter((p) => p.status === 'PASS').length} pass, ${failedPulls.length} fail, ${pulls.filter((p) => p.status === 'WARN').length} warn, ${pulls.filter((p) => p.status === 'SKIP').length} skipped`);
  say(`Report: ${join(OUT, 'report.json')}`);

  if (fatalStart) process.exit(2);
  process.exit(fatalPages.length || failedPulls.length ? 1 : 0);
}

main().catch((e) => {
  console.error(`demo-smoke crashed: ${msg(e)}`);
  process.exit(2);
});
