/**
 * The recording harness for the agency's GSTR-3B demos: a real browser against the local servers, a video
 * per journey, and a caption card that names each step's action and the result to look for. The card sits
 * top-right, clear of the step buttons (bottom), the figures (centre) and the toasts (bottom-right).
 */
import { chromium, type Browser, type BrowserContext, type Page } from '@playwright/test';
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

export async function caption(page: Page, action: string, expected: string, holdMs = 3200): Promise<void> {
  await dismissBanner(page);
  await page.evaluate(([a, e]) => {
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
    box.innerHTML = `<div style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#a5b4fc;margin-bottom:4px">Action</div><div style="font-weight:600">${a}</div>`
      + (e ? `<div style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:#86efac;margin:8px 0 4px">Expected</div><div>${e}</div>` : '');
  }, [action, expected]);
  await sleep(holdMs);
}

export async function clearCaption(page: Page): Promise<void> {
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
