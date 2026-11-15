/** Survey walk for CA guide 2 (scenario 2): every screen of the natural journey, full page, with its text. */
import { chromium } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { creds, login, openCase, portal, dismissBanner, sleep } from './lib.js';

const c = creds()['2']!;
const OUTDIR = process.env.SURVEY_OUT!; mkdirSync(OUTDIR, { recursive: true });
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000002X' });
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
await context.addInitScript(() => { try { const ist = new Date(Date.now() + 5.5 * 3600e3); sessionStorage.setItem('attendance_checkin_shown', `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`); } catch { /* fine */ } });
const page = await context.newPage(); page.setDefaultTimeout(30_000);
const btn = (n: RegExp | string) => page.getByRole('button', { name: n }).first();
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
let n = 0;
const shot = async (name: string) => { await dismissBanner(page); await sleep(800); const f = `${OUTDIR}/${String(++n).padStart(2, '0')}-${name}`; await page.screenshot({ path: `${f}.png`, fullPage: true }); writeFileSync(`${f}.txt`, (await page.locator('body').innerText()).replace(/[ \t]+/g, ' ')); console.log('shot', f); };
process.on('unhandledRejection', async (e) => { console.error(e); await shot('FAILED').catch(() => undefined); await browser.close(); process.exit(1); });
const upstream = () => page.locator('[class*="rounded-xl"]', { hasText: 'Upstream work' }).last();
const lineButton = (t: string, b: string) => upstream().getByText(t, { exact: true }).first().locator(`xpath=ancestor::*[.//button[normalize-space()="${b}"]][1]`).getByRole('button', { name: b }).first();

await login(page, c);
await openCase(page, c); await sleep(1500); await shot('panel');
await lineButton('Credit decision on each purchase', 'View').click();
await text(/Table 4 as it will go into GSTR-3B/).waitFor({ timeout: 120_000 }); await sleep(2000); await shot('itc-position');
const header = page.locator('thead input[type=checkbox]').first();
console.log('header checkbox', await header.count());
if (await header.count()) { await header.check(); } else { for (const d of ['HP/2210', 'CR/881', 'FRT/77', '7654321', 'ISD/14']) await page.locator('tr', { hasText: d }).locator('input[type=checkbox]').first().check().catch(() => console.log('no row', d)); }
await sleep(1200); await shot('itc-position-all-picked');
await page.getByRole('button', { name: 'Claim', exact: true }).first().click(); await text(/5 of 5 decided/).waitFor({ timeout: 30_000 }).catch(() => console.log('not 5 of 5')); await sleep(1500); await shot('itc-position-claimed');
await page.getByRole('link', { name: 'Back to GSTR-3B' }).click(); await btn(/Start filing/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('panel-after-itc');
await btn('No IMS changes').click(); await sleep(2000);
await lineButton('Reverse-charge purchases', 'Confirm').click(); await text('Confirm reverse-charge purchases', true).waitFor(); await sleep(1200); await shot('rcm-dialog');
await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click(); await sleep(2500); await shot('panel-settled');
await btn(/Start filing/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('outward');
await btn(/Enter, zeros included/).click().catch(() => console.log('no notes button')); await sleep(2000);
await btn(/Confirm, zeros included/).click(); await sleep(2500); await shot('outward-confirmed');
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('itc');
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('review');
await btn('Mark reviewed').click(); await sleep(2500);
await btn(/Next · Offset/).click(); await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(2000); await shot('offset');
await btn(/Next · File/).click(); await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 90_000 }); await sleep(1200);
await btn(/^File through AuditGlide/).click(); await sleep(2500); await shot('file');
await btn(/Save on the portal/).click(); await text(/Pay and settle/).first().waitFor(); await sleep(6000);
await btn(/Pay and settle/).click(); await sleep(6000);
await btn(/Confirm the breakup/).click(); await btn(/Send the code/).waitFor({ timeout: 90_000 }); await sleep(1500); await shot('file-breakup');
await btn(/Send the code/).click(); await page.getByLabel('Filing code').waitFor({ timeout: 60_000 });
await page.getByLabel('Filing code').fill('123456'); await btn(/^File$/).click();
await text(/GSTR-3B filed/).waitFor({ timeout: 120_000 }); await sleep(2500); await shot('filed');
await browser.close(); console.log('done');
