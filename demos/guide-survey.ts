/**
 * Survey walk for the CA screen guides: no video, a full-page screenshot of every screen on the journey, and the
 * page text beside each, so the guide pages and the video captions can be written from what is actually on screen.
 * Usage: DEMO_SCRATCH=... SURVEY_OUT=... tsx demos/guide-survey.ts <scenario 1|2>
 */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { creds, login, openCase, portal, demoData, dismissBanner, sleep, BASE } from './lib.js';

const key = process.argv[2] ?? '1';
const c = creds()[key]!;
const OUTDIR = process.env.SURVEY_OUT!;
mkdirSync(OUTDIR, { recursive: true });
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: key === '1' ? 'AA271026000001X' : 'AA271026000002X' });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
await context.addInitScript(() => {
  try {
    const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
    sessionStorage.setItem('attendance_checkin_shown', `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`);
  } catch { /* fine */ }
});
const page = await context.newPage();
page.setDefaultTimeout(30_000);
const btn = (name: RegExp | string) => page.getByRole('button', { name }).first();
let n = 0;
const shot = async (name: string) => {
  await dismissBanner(page);
  await sleep(800);
  const f = `${OUTDIR}/${String(++n).padStart(2, '0')}-${name}`;
  await page.screenshot({ path: `${f}.png`, fullPage: true });
  writeFileSync(`${f}.txt`, (await page.locator('body').innerText()).replace(/[ \t]+/g, ' '));
  console.log('shot', f);
};
const fail = async (e: unknown) => { console.error(e); await shot('FAILED').catch(() => undefined); await browser.close(); process.exit(1); };
process.on('unhandledRejection', fail);

await login(page, c);
await page.goto(`${BASE}/cases`); await sleep(2500); await shot('cases-list');
await page.goto(`${BASE}/cases/${c.caseId}`); await sleep(3000); await shot('case-detail');
await openCase(page, c); await sleep(1500); await shot('gstr3b-case-panel');
await btn('No IMS changes').click(); await sleep(2500); await shot('after-ims');
await btn('Confirm').click(); await sleep(1500); await shot('rcm-dialog');
await btn('Confirm').click(); await sleep(2500); await shot('after-rcm');
await btn(/Start filing/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('step1-outward');
await btn(/5 File/).click(); await page.getByText(/Not ready to file/).first().waitFor({ timeout: 90_000 }); await sleep(1000); await shot('file-not-ready');
await btn(/Go to Outward/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1000);
await btn(/Confirm, zeros included/).click(); await sleep(2500); await shot('step1-table5-confirmed');
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('step2-itc');
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('step3-review');
await btn('Mark reviewed').click(); await sleep(2500); await shot('step3-reviewed');
await btn(/Next · Offset/).click(); await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(2000); await shot('step4-offset');
demoData(`deposit ${key} 5000`);
await btn(/Refresh ledgers/).click();
await page.getByText(/Nothing to pay/).first().waitFor({ timeout: 40_000 }).catch(() => undefined); await sleep(1500); await shot('step4-offset-after-deposit');
await btn(/Next · File/).click(); await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('step5-file-choose');
await btn(/^File through AuditGlide/).click(); await sleep(3000); await shot('step5-file-four-steps');
await btn(/Save on the portal/).click(); await sleep(6000); await shot('step5-saved');
await btn(/Pay and settle/).click(); await sleep(6000); await shot('step5-paid');
await btn(/Confirm the breakup/).click(); await sleep(6000); await shot('step5-breakup');
await btn(/Send the code/).click(); await page.getByLabel('Filing code').waitFor({ timeout: 60_000 }); await sleep(1500); await shot('step5-code-sent');
await page.getByLabel('Filing code').fill('123456'); await btn(/^File$/).click();
await page.getByText(/GSTR-3B filed/).first().waitFor({ timeout: 120_000 }); await sleep(2500); await shot('filed');
await browser.close();
console.log('done');
