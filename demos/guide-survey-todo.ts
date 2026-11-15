import { chromium } from '@playwright/test';
import { creds, login, sleep, BASE } from './lib.js';
const c = creds()['1']!;
const b = await chromium.launch({ headless: true });
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { try { const ist = new Date(Date.now() + 5.5 * 3600e3); sessionStorage.setItem('attendance_checkin_shown', `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`); } catch { /* */ } });
const p = await ctx.newPage();
await login(p, c);
for (const [path, name] of [['/todo', 'my-todo'], ['/', 'dashboard']] as const) {
  await p.goto(`${BASE}${path}`); await sleep(3500);
  await p.screenshot({ path: `${process.env.SURVEY_OUT}/40-${name}.png` });
}
await b.close();
