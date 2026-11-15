/**
 * Demo 4 · Quarterly filing with an older Rule 37A obligation.
 * QRMP client, July–September 2026; August's 2B missing at first; a January claim whose supplier has not filed
 * the GSTR-3B for the period they reported it in.
 */
import { open, login, openCase, creds, caption, clearCaption, sleep, portal, snap, demoData, BASE } from './lib.js';
import { btn as B, confirmUpstream, throughSteps, portalRun, filedSummary, openPosition } from './flow.js';
const c = creds()['4']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA270926000004X' });
const { page, finish } = await open('04-quarterly-rule-37a');
const btn = (n: RegExp | string) => B(page, n);
const fail = async (e: unknown) => { console.error(e); try { await snap(page, '04-failed'); await finish(); } catch { /* nothing */ } process.exit(1); };
process.on('uncaughtException', fail); process.on('unhandledRejection', fail);
const dumpText = async (from: string, len = 1200) => { const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf(from); console.log('TEXT', b.slice(i >= 0 ? i : 0, (i >= 0 ? i : 0) + len)); };

await caption(page, 'Sign in as the firm\'s partner.', 'The dashboard opens.', 1200);
await login(page, c);
await caption(page, 'Open Mehta Traders\' GSTR-3B case for the September quarter.', 'A quarterly filer: one return for July, August and September, filed in October.', 1500);
await openCase(page, c, /Start filing|2B|Refresh/);
await sleep(2000);
await dumpText('GSTR-3B filing', 1600);
await caption(page, 'The panel: "Files quarterly · Jul–Sep 2026". The 2B line names the month that is missing.', 'August\'s 2B is not in hand: the quarter cannot be added up until it is.', 7000);
await caption(page, 'August\'s 2B arrives (the portal is read again).', 'The 2B line turns green for all three months; the quarter can be prepared.', 1500);
demoData('aug2b 4');
await openCase(page, c);
await sleep(1500);
await caption(page, 'Three months in hand.', 'Credit on the quarter\'s purchases is undecided: our suggestion stands on each.', 5000);

await caption(page, 'The older claim. Open ITC Position for January 2026: the supplier reported HP/0119 in their January return.', 'The Rule 37A panel lists the supplier\'s GSTR-3B for 01/2026: not checked.', 1500);
await openPosition(page, BASE, c.clientId, '012026', undefined, c);
await page.mouse.wheel(0, 900); await sleep(1200);
await caption(page, 'Record what the portal shows: the supplier has NOT filed the GSTR-3B for 01/2026.', 'Credit claimed in January (FY 2025-26) is checked at 30 September 2026 and reversed by 30 November 2026.', 1500);
await page.locator('li', { hasText: /GSTR-3B for 01\/2026/ }).getByRole('button', { name: 'Not filed' }).click(); await sleep(3500);
await dumpText('Rule 37A', 600);
await caption(page, 'Back to the September quarter\'s ITC Position.', 'HP/0119 is carried in: Supplier reported the sale but has not filed their GSTR-3B (Rule 37A). Reverse ₹18,000 in this quarter, the last return before 30 November.', 1500);
await openPosition(page, BASE, c.clientId, '092026', undefined, c);
await page.mouse.wheel(0, 700); await sleep(1200);
await caption(page, 'The carried row: give back for now, reason Rule 37A, ₹18,000.', 'Table 4 for the quarter: A(5) the three months\' purchases, B(2) ₹18,000. Document month 01/2026 · supplier\'s return 01/2026 · claimed 01/2026 · filed in the Jul–Sep quarter.', 8000);
await dumpText('HP/0119', 500);
await page.mouse.wheel(0, -700); await sleep(800);
await caption(page, 'Table 4, the quarter.', 'Three months added once: no invoice counted twice. The 37A reversal sits in 4(B)(2).', 7000);

await openCase(page, c);
await confirmUpstream(page, { rcmNote: 'No reverse-charge purchases: zeros. One confirmation per month of the quarter, July, August and September.' });
await dumpText('GSTR-3B filing', 1200);
await throughSteps(page, { outwardNote: 'The quarter\'s GSTR-1: CGST ₹27,000 + SGST ₹27,000 on ₹3,00,000.', itcNote: 'A(5) the three months\' credit · B(2) ₹18,000 under Rule 37A · one quarterly Table 4. Net IGST goes below zero: the ₹15,300 excess reversal is added to the liability, as the portal does.', offsetNote: 'The quarter\'s liability including the ₹15,300 excess reversal on IGST; credit first, the rest to cash.' });
await portalRun(page, 'AA270926000004X');
await caption(page, 'The quarter is filed, in October, before the 30 November date.', 'ARN AA270926000004X.', 4000);
await filedSummary(page, c, 'One return for Jul–Sep 2026. The 37A reversal was included in time.');
await clearCaption(page);
await finish();
