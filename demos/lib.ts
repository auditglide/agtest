/**
 * The recording harness for the agency's GSTR-3B demos: a real browser against the local servers, a video
 * per journey, and a caption card that names each step's action and the result to look for. The card sits
 * top-right, clear of the step buttons (bottom), the figures (centre) and the toasts (bottom-right).
 */
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from '@playwright/test';
import { readFileSync, writeFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs';
import { execSync } from 'node:child_process';
import path from 'node:path';

export const S = process.env.DEMO_SCRATCH!;
export const OUT = process.env.DEMO_OUT!;
export const BASE = process.env.BASE_URL ?? 'http://localhost:5173';
export const API = '/Users/shaina/Desktop/Manas/MyStuff/AuditGlide/code/auditglideapi';
export type Creds = { email: string; password: string; firmid: string; clientId: string; caseId: string; gstin: string };
export const creds = (): Record<string, Creds> => JSON.parse(readFileSync(`${S}/demo-creds.json`, 'utf8'));

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function open(name: string): Promise<{ browser: Browser; context: BrowserContext; page: Page; finish: () => Promise<string> }> {
  const videoDir = `${S}/demo/video-${name}`;
  rmSync(videoDir, { recursive: true, force: true });
  mkdirSync(videoDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } }, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  // The attendance check-in dialog keys off this session flag: set, it stays away from the recording.
  await context.addInitScript(() => {
    try {
      const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      sessionStorage.setItem('attendance_checkin_shown', `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`);
    } catch { /* fine */ }
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const finish = async () => {
    await sleep(2500);
    await context.close();
    await browser.close();
    const webm = readdirSync(videoDir).filter((f) => f.endsWith('.webm')).sort((a, b) => statSync(path.join(videoDir, b)).mtimeMs - statSync(path.join(videoDir, a)).mtimeMs)[0]!;
    const src = path.join(videoDir, webm);
    mkdirSync(OUT, { recursive: true });
    const mp4 = path.join(OUT, `${name}.mp4`);
    execSync(`ffmpeg -y -loglevel error -i "${src}" -c:v libx264 -pix_fmt yuv420p -movflags +faststart "${mp4}"`);
    return mp4;
  };
  return { browser, context, page, finish };
}

/** The caption card: what is being done, and what to look for. Pauses so the result is readable. */
/** The "office PC isn't running" notice: true of this machine, and not part of any journey. Dismissed when it shows. */
export async function dismissBanner(page: Page): Promise<void> {
  const x = page.getByRole('button', { name: 'Dismiss' }).first();
  if (await x.isVisible().catch(() => false)) await x.click({ timeout: 2000 }).catch(() => undefined);
}

export async function caption(page: Page, action: string, expected: string, holdMs = 3200, labels: [string, string] = ['Action', 'Expected']): Promise<void> {
  await dismissBanner(page);
  await page.evaluate(([a, e, la, le]) => {
    let box = document.getElementById('demo-caption');
    if (!box) {
      box = document.createElement('div');
      box.id = 'demo-caption';
      // Over the left navigation, which no journey uses: the screen's own area stays clear of it.
      Object.assign(box.style, {
        position: 'fixed', top: '104px', left: '10px', width: '236px', zIndex: '2147483647', padding: '10px 12px',
        background: 'rgba(15, 23, 42, 0.94)', color: '#f8fafc', borderRadius: '10px', font: '12.5px/1.45 -apple-system, Segoe UI, sans-serif',
        boxShadow: '0 6px 24px rgba(0,0,0,0.3)', pointerEvents: 'none',
      } as Partial<CSSStyleDeclaration>);
      document.body.appendChild(box);
    }
    // A highlighted element under the card's usual place (the left menu) moves the card to the bottom-left.
    const hl = document.getElementById('demo-hl');
    const r = hl && hl.style.display !== 'none' ? hl.getBoundingClientRect() : null;
    const clash = !!r && r.left < 250 && r.top < 420;
    Object.assign(box.style, clash ? { top: 'auto', bottom: '20px' } : { top: '104px', bottom: 'auto' });
    box.innerHTML = `<div style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#a5b4fc;margin-bottom:4px">${la}</div><div style="font-weight:600">${a}</div>`
      + (e ? `<div style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#86efac;margin:8px 0 4px">${le}</div><div>${e}</div>` : '');
  }, [action, expected, labels[0], labels[1]]);
  await sleep(holdMs);
}

/**
 * What a caption is about, boxed on the screen the way the PDF guides box it: a red rounded frame round the
 * element (or round two elements together), with the rest of the screen dimmed a little. The frame follows the
 * element as the page scrolls and disappears when the element does (a click that changes the page).
 */
export interface Target { at: Locator; also?: Locator; closest?: string; wide?: number }
export async function highlight(page: Page, t: Target | null): Promise<void> {
  await page.evaluate(() => {
    document.querySelectorAll('[data-demo-hl]').forEach((e) => e.removeAttribute('data-demo-hl'));
    document.getElementById('demo-hl')?.remove();
  });
  if (!t) return;
  const mark = async (l: Locator) => l.first().evaluate((el, o) => {
    let x: Element = el;
    if (o.closest) x = el.closest(o.closest) ?? el;
    if (o.wide) { let p: Element | null = el; while (p && p.getBoundingClientRect().width < o.wide) p = p.parentElement; x = p ?? el; }
    x.setAttribute('data-demo-hl', '1');
  }, { closest: t.closest ?? null, wide: t.wide ?? null }, { timeout: 8000 });
  await mark(t.at);
  if (t.also) await mark(t.also);
  await t.at.first().evaluate((el) => el.closest('[data-demo-hl]')?.scrollIntoView({ block: 'center', behavior: 'smooth' }) ?? el.scrollIntoView({ block: 'center', behavior: 'smooth' })).catch(() => undefined);
  // Sent as text: the script runner renames inner helper functions, which the browser would not know.
  await page.evaluate(`(() => {
    const box = document.createElement('div');
    box.id = 'demo-hl';
    Object.assign(box.style, {
      position: 'fixed', zIndex: '2147483646', pointerEvents: 'none', border: '3px solid #e11d48', borderRadius: '9px',
      boxShadow: '0 0 0 9999px rgba(15, 23, 42, 0.22)', transition: 'all 120ms ease-out', display: 'none',
    });
    document.body.appendChild(box);
    const tick = () => {
      if (!document.getElementById('demo-hl')) return;
      const els = [...document.querySelectorAll('[data-demo-hl]')].filter((e) => e.isConnected);
      if (!els.length) { box.style.display = 'none'; requestAnimationFrame(tick); return; }
      const rs = els.map((e) => e.getBoundingClientRect());
      const x0 = Math.min(...rs.map((r) => r.left)) - 6, y0 = Math.min(...rs.map((r) => r.top)) - 6;
      const x1 = Math.max(...rs.map((r) => r.right)) + 6, y1 = Math.max(...rs.map((r) => r.bottom)) + 6;
      Object.assign(box.style, { display: 'block', left: x0 + 'px', top: y0 + 'px', width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  })()`);
  await sleep(700);
}

export async function clearCaption(page: Page): Promise<void> {
  await highlight(page, null).catch(() => undefined);
  await page.evaluate(() => document.getElementById('demo-caption')?.remove());
}

export async function login(page: Page, c: Creds): Promise<void> {
  await page.goto(`${BASE}/login`);
  await page.getByPlaceholder('you@yourfirm.com').fill(c.email);
  await page.getByPlaceholder('••••••••').fill(c.password);
  await page.getByRole('button', { name: /sign in|log in|login/i }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
}

/** Opens the case and waits for the panel, dismissing any first-visit dialog that appears meanwhile. */
/** A full page load refreshes the session; if that refresh loses a race the app shows the sign-in form. Sign in again. */
export async function ensureSignedIn(page: Page, c: Creds, thenGoto?: string): Promise<void> {
  await sleep(1500);
  if (await page.getByPlaceholder('you@yourfirm.com').isVisible().catch(() => false)) {
    await login(page, c);
    if (thenGoto) await page.goto(thenGoto);
  }
}

export async function openCase(page: Page, c: Creds, readyText: RegExp | string = /Start filing|Filed/): Promise<void> {
  await page.goto(`${BASE}/cases/${c.caseId}/gstr3b`);
  await ensureSignedIn(page, c, `${BASE}/cases/${c.caseId}/gstr3b`);
  const until = Date.now() + 150_000;
  while (Date.now() < until) {
    for (const b of ['Skip for now', 'Close']) {
      const btn = page.getByRole('button', { name: b }).first();
      if (await btn.isVisible().catch(() => false)) { await btn.click().catch(() => undefined); await sleep(300); }
    }
    if (await page.getByRole('button', { name: readyText }).first().isVisible().catch(() => false)) return;
    if (await page.getByText(readyText).first().isVisible().catch(() => false)) return;
    await sleep(500);
  }
  throw new Error('case panel did not become ready');
}

/** Flip the stub portal's behaviour mid-recording. */
export function portal(scenario: Record<string, unknown>): void {
  const file = `${S}/demo/stub-scenario.json`;
  const cur = JSON.parse(readFileSync(file, 'utf8'));
  writeFileSync(file, JSON.stringify({ ...cur, ...scenario }));
}

/** Run a demo data command against AGTest (a deposit, a filed month). */
export function demoData(args: string): void {
  execSync(`source ~/.nvm/nvm.sh && nvm use 22 >/dev/null && NODE_ENV=test DEMO_SCRATCH="${S}" npx tsx scripts/demo/_g3demo.ts ${args}`, { cwd: API, shell: '/bin/zsh', stdio: 'inherit' });
}

export async function snap(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${S}/demo/shot-${name}.png`, fullPage: false });
}
