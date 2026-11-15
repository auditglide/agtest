/**
 * Demo 3 · Deferred first claim → reversal → payment → reclaim.
 * April invoice ₹1,18,000 incl. ₹18,000 ITC, held pending until October; ₹59,000 unpaid at October, past 180 days.
 */
import { open, login, openCase, creds, caption, clearCaption, sleep, portal, snap, demoData, BASE } from './lib.js';
import { btn as B, confirmUpstream, throughSteps, portalRun, filedSummary, pick, row, openPosition, settle } from './flow.js';
const all = creds() as Record<string, ReturnType<typeof creds>[string]>;
const c = all['3']!, cNov = all['3nov']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000003X' });
const { page, finish } = await open('03-deferred-claim-reversal-reclaim');
const btn = (n: RegExp | string) => B(page, n);
const fail = async (e: unknown) => { console.error(e); try { await snap(page, '03-failed'); await finish(); } catch { /* nothing */ } process.exit(1); };
process.on('uncaughtException', fail); process.on('unhandledRejection', fail);
const dumpText = async (from: string, len = 900) => { const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf(from); console.log('TEXT', b.slice(i >= 0 ? i : 0, (i >= 0 ? i : 0) + len)); };

await caption(page, 'Sign in as the firm\'s partner.', 'The dashboard opens.', 1200);
await login(page, c);
await caption(page, 'Open Saffron Solutions\' GSTR-3B case for October 2026.', 'An April invoice has been held pending since April: goods arrived late.', 1500);
await openCase(page, c);
await caption(page, 'The panel: credit on 2 purchases undecided, one of them April\'s.', 'Open ITC Position to decide them.', 5000);

await caption(page, 'ITC Position, October: April\'s invoice HP/0412 appears as a first claim carried from 04/2026.', 'Suggested: Claim ₹18,000 on 4(A)(5), outside October\'s 2B cap.', 1500);
await openPosition(page, BASE, c.clientId, '102026', undefined, c);
await page.mouse.wheel(0, 700); await sleep(1000);
await caption(page, 'April\'s invoice, carried.', '"from 04/2026" on the row. Claim suggested; nobody has decided.', 6000);
await caption(page, 'Record ₹59,000 of the ₹1,18,000 still unpaid.', 'Past 180 days: the credit is claimed gross and the unpaid half reversed. 4(A)(5) ₹18,000, 4(B)(2) ₹9,000, net ₹9,000.', 1500);
await pick(page, 'HP/0412');
await page.getByLabel('Unpaid amount').fill('59000'); await sleep(600);
await btn('Set unpaid').click(); await settle(page, 2500);
await dumpText('A(5) All other credit', 700);
await caption(page, 'Save the treatment: give back for now, reason Rule 37.', 'Table 4 unchanged: ₹18,000 gross, ₹9,000 reversed. The row shows "₹59,000 unpaid".', 1500);
await pick(page, 'HP/0412');
await page.getByLabel('Reason').selectOption('rule37'); await sleep(500);
await btn('Give back for now').click(); await settle(page, 2500);
await page.mouse.wheel(0, -700); await sleep(800);
await caption(page, 'Table 4 after the decision.', 'A(5) ₹18,000 · B(2) ₹9,000 · C net ₹9,000. The checks pass.', 7000);
await page.mouse.wheel(0, 700); await sleep(800);

await caption(page, 'Now the other reason: the goods were not received. Give back for now, reason "Goods or services not received".', 'The whole ₹18,000 is reversed, paid or not: net credit 0.', 1500);
await pick(page, 'HP/0412');
await page.getByLabel('Reason').selectOption('goods_not_received'); await sleep(500);
await btn('Give back for now').click(); await settle(page, 2500);
await page.mouse.wheel(0, -700); await sleep(800);
await caption(page, 'Table 4 with "goods not received".', 'B(2) ₹18,000, net 0. Changing the reason changed the calculation.', 7000);
await page.mouse.wheel(0, 700); await sleep(800);
await caption(page, 'Mark the supplier paid.', 'Nothing changes: payment does not satisfy the receipt condition. The credit stays out until the firm says the goods arrived.', 1500);
await pick(page, 'HP/0412');
await btn('Mark supplier paid').click(); await settle(page, 2500);
await page.mouse.wheel(0, -700); await sleep(800);
await caption(page, 'Still ₹18,000 in 4(B)(2).', 'Payment alone does not release credit reversed for goods not received.', 7000);
await page.mouse.wheel(0, 700); await sleep(800);
await caption(page, 'Back to the real case: the goods did arrive, ₹59,000 is unpaid. Set the unpaid amount and the Rule 37 reason again.', '₹9,000 reversed, net ₹9,000.', 1500);
await pick(page, 'HP/0412');
await page.getByLabel('Unpaid amount').fill('59000'); await sleep(500);
await btn('Set unpaid').click(); await settle(page, 2500);
await pick(page, 'HP/0412');
await page.getByLabel('Reason').selectOption('rule37'); await sleep(500);
await btn('Give back for now').click(); await settle(page, 2500);
await dumpText('A(5) All other credit', 700);
await caption(page, 'Decide October\'s own invoice too: claim.', 'Both decided. Back to the case to file.', 1500);
await pick(page, 'HP/1007');
await btn('Claim').click(); await settle(page, 2500);

await openCase(page, c);
await confirmUpstream(page, { rcmNote: 'No reverse-charge purchases: zeros.' });
await throughSteps(page, { itcNote: '4(A)(5) ₹23,000 (April\'s ₹18,000 gross + October\'s ₹5,000) · 4(B)(2) ₹9,000 · net ₹14,000.', offsetNote: 'IGST ₹30,000 payable: ₹14,000 through credit, ₹16,000 to cash.' });
await portalRun(page, 'AA271026000003X');
await caption(page, 'October filed.', 'The ₹9,000 reversal is frozen as filed; it is what November can take back.', 5000);
demoData('filed 3 102026');
demoData('reversal 3 9000');   // the portal's reversal and reclaim statement now carries October's ₹9,000

await caption(page, 'November. Open the November case, then ITC Position.', 'HP/0412 is carried again: "Reversed under Rule 37. Reclaim once the supplier is paid."', 1500);
await openPosition(page, BASE, c.clientId, '112026', undefined, c);
await page.mouse.wheel(0, 700); await sleep(1000);
await caption(page, 'The carried row in November.', 'Pending, ₹9,000 reversed and waiting for payment. The reclaim ledger opened at ₹9,000.', 6000);
await caption(page, 'The supplier is paid in full: mark it.', 'Suggested: take back the past reversal, ₹9,000. Not ₹18,000: only what was reversed returns.', 1500);
await pick(page, 'HP/0412');
await btn('Mark supplier paid').click(); await settle(page, 2500);
await dumpText('HP/0412', 400);
await caption(page, 'Save it: take back a past reversal.', '4(A)(5) carries the ₹9,000 again and 4(D)(1) discloses it. Checks pass.', 1500);
await pick(page, 'HP/0412');
await btn('Take back a past reversal').click(); await settle(page, 2500);
await pick(page, 'HP/1105');
await btn('Claim').click(); await settle(page, 2500);
await page.mouse.wheel(0, -700); await sleep(800);
await caption(page, 'Table 4, November.', 'A(5) ₹14,000 (November\'s ₹5,000 + reclaim ₹9,000) · D(1) ₹9,000 · reclaim ledger closes at 0.', 8000);

await openCase(page, cNov);
await confirmUpstream(page, { rcmNote: 'No reverse-charge purchases: zeros.' });
await throughSteps(page, { itcNote: '4(A)(5) ₹14,000 · 4(D)(1) ₹9,000 · net ₹14,000.', offsetNote: 'IGST ₹30,000 payable: ₹14,000 through credit, ₹16,000 to cash.' });
await portalRun(page, 'AA271126000003X');
await caption(page, 'November filed.', 'The reclaim is recorded against the invoice\'s history.', 4000);
demoData('filed 3 112026');
demoData('reversal 3 0');   // the portal's statement after November: the ₹9,000 taken back, nothing left

await caption(page, 'December\'s opening position.', 'Reclaim ledger opening ₹0. HP/0412 has no row: reversed, paid, taken back once. No repeat reclaim is offered.', 1500);
await openPosition(page, BASE, c.clientId, '122026', undefined, c);
await caption(page, 'December.', 'Reclaim ledger ₹0 opening. Only December\'s own invoices to decide.', 8000);
await dumpText('RECLAIM LEDGER', 400);
await clearCaption(page);
await finish();
