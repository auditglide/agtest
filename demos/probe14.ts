/**
 * Round 14 screen check, not a demo: a fresh scenario-1 case, screenshots of the changed screens at
 * 1440×900, and the filed PDF downloaded once. Nothing is captioned.
 */
import { writeFileSync } from 'node:fs';
import { open, login, openCase, creds, sleep, demoData, portal, snap, S } from './lib.js';
demoData('seed 1');
demoData('tidy 1');
const c = creds()['1']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000014X' });
const { page, finish } = await open('probe14');
const btn = (name: RegExp | string) => page.getByRole('button', { name }).first();
process.on('uncaughtException', async (e) => { console.error(e); try { await snap(page, 'p14-failed'); await finish(); } catch { /* nothing */ } process.exit(1); });
process.on('unhandledRejection', async (e) => { console.error(e); try { await snap(page, 'p14-failed'); await finish(); } catch { /* nothing */ } process.exit(1); });
const text = async (from: string, len = 500) => { const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf(from); console.log('TEXT', b.slice(i >= 0 ? i : 0, (i >= 0 ? i : 0) + len)); };

await login(page, c);
await openCase(page, c);
await sleep(1500);
await snap(page, 'p14-1-case-panel');
await text('Estimated this month', 420);

await btn('No IMS changes').click(); await sleep(2500);
await btn('Confirm').click(); await sleep(1200);
await btn('Confirm').click(); await sleep(2500);
await btn(/Start filing/).click();
await btn(/Next · ITC/).waitFor({ timeout: 90_000 });
// Straight to File, nothing done: the strip must NOT tick the steps behind, and each blocker names its step.
await btn(/File$/).click();
await btn(/Download the JSON|File through AuditGlide|Save on the portal/).waitFor({ timeout: 90_000 }); await sleep(1500);
await snap(page, 'p14-2-file-blockers');
await text('Not ready to file', 700);
// A blocker's button goes to its step.
await btn(/Go to Review/).click();
await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1000);
await snap(page, 'p14-3-review-from-blocker');
await btn(/Offset & pay$/).click();
await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(1500);
await snap(page, 'p14-4-offset');
await text('6.2', 700);
// Additional interest: ₹100 IGST, saved, then cleared.
await page.getByLabel('Additional interest IGST').fill('100');
await btn('Save').click(); await page.getByText(/^Saved /).waitFor({ timeout: 60_000 }); await sleep(1500);
await snap(page, 'p14-5-offset-interest');
await text('Interest (5.1)', 500);
await text('You are', 10);
await page.getByLabel('Additional interest IGST').fill('');
await btn('Save').click(); await page.getByText(/^Saved /).waitFor({ state: 'detached', timeout: 60_000 }); await sleep(1000);

// Finish the return the normal way.
await btn(/Outward$/).click();
await btn(/Next · ITC/).waitFor({ timeout: 90_000 });
if (await btn(/Confirm, zeros included/).isVisible().catch(() => false)) { await btn(/Confirm, zeros included/).click(); await sleep(2500); }
await btn(/Review$/).click();
await btn(/Next · Offset/).waitFor({ timeout: 90_000 });
await btn('Mark reviewed').click(); await sleep(2500);
demoData('deposit 1 5000');
await btn(/Offset & pay$/).click();
await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(1500);
await snap(page, 'p14-6-offset-paid');
await btn(/Next · File/).click();
await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 90_000 }); await sleep(1500);
// Ticks: Outward, ITC, Review, Offset all finished now.
await snap(page, 'p14-7-file-ready');
await text('You are filing', 400);
if (await btn(/^File through AuditGlide/).isVisible().catch(() => false)) { await btn(/^File through AuditGlide/).click(); await sleep(2500); }
await btn(/Save on the portal/).click(); await sleep(5000);
await btn(/Pay and settle/).click(); await sleep(5000);
await btn(/Confirm the breakup/).click(); await sleep(5000);
await btn(/Send the code/).click();
await page.getByLabel('Filing code').waitFor({ timeout: 60_000 }); await sleep(1500);
await page.getByLabel('Filing code').fill('123456');
await btn(/^File$/).click();
// The Filed screen replaces the step by itself.
await page.getByText(/GSTR-3B filed for/).first().waitFor({ timeout: 120_000 }); await sleep(2500);
await snap(page, 'p14-8-filed');
await text('GSTR-3B filed', 600);
const [download] = await Promise.all([
  page.waitForEvent('download', { timeout: 60_000 }),
  btn(/Acknowledgement and computation/).click(),
]);
const pdfPath = `${S}/demo/p14-filed.pdf`;
await download.saveAs(pdfPath);
writeFileSync(`${S}/demo/p14-download.txt`, download.suggestedFilename());
console.log('PDF', download.suggestedFilename());
await sleep(1000);
await finish();
