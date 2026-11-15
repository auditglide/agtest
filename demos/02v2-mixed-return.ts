/**
 * Demo 2 · Mixed monthly return: intra- and inter-state sales, an export with payment, a domestic credit note,
 * two ordinary purchases, a reverse-charge freight bill, a bill of entry and an ISD distribution.
 * A missing confirmation is shown first, then resolved.
 */
import { open, login, openCase, creds, caption, clearCaption, sleep, portal, snap, BASE } from './lib.js';
const c = creds()['2']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000002X' });
const { page, finish } = await open('02v2-mixed-return-rcm-categories');
const btn = (name: RegExp | string) => page.getByRole('button', { name }).first();
const fail = async (e: unknown) => { console.error(e); try { await snap(page, '02-failed'); await finish(); } catch { /* nothing */ } process.exit(1); };
process.on('uncaughtException', fail); process.on('unhandledRejection', fail);
const dumpText = async (from: string, len = 900) => { const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf(from); console.log('TEXT', b.slice(i >= 0 ? i : 0, (i >= 0 ? i : 0) + len)); };

await caption(page, 'Sign in as the firm\'s partner.', 'The dashboard opens.', 1200);
await login(page, c);
await caption(page, 'Open Orbit Polymers\' GSTR-3B case for October 2026.', 'A month with sales of every kind, and credit of every kind.', 1500);
await openCase(page, c);
await caption(page, 'Read the panel: output tax ₹86,400, reverse charge ₹1,000 cash only, ITC to use ₹34,000: payable in cash ₹53,400.', 'The ledgers as read cover it: deposit still needed ₹0. Three lines need a hand: IMS not confirmed, 5 purchases undecided, reverse charge not confirmed.', 8000);

await caption(page, 'Go straight to File to see what stops the filing.', 'Not ready to file: every missing confirmation is listed by name.', 1500);
await btn(/Start filing/).click();
await btn(/Next · ITC/).waitFor({ timeout: 120_000 });
await btn(/5 File/).click();
await page.getByText(/Not ready to file/).first().waitFor({ timeout: 120_000 }); await sleep(1000);
await caption(page, 'The blockers, in order, each a button to the step that clears it.', 'Reverse charge not confirmed · Table 5 not confirmed · notes beside exports not placed · IMS not confirmed · not reviewed. The strip ticks nothing: none of the steps is done.', 8000);

await caption(page, 'Go to the case from the reverse-charge blocker, and confirm the freight bill.', 'The dialog is filled from the register: ₹20,000 taxable, IGST ₹1,000. Confirming sets 3.1(d) and 4(A)(3).', 1500);
await btn(/Go to the case/).first().click();
await btn('Confirm').waitFor({ timeout: 120_000 }); await sleep(800);
await btn('Confirm').click(); await sleep(1500);
await snap(page, '02-rcm-dialog');
await caption(page, 'Confirm.', 'Reverse charge confirmed: IGST ₹1,000, payable in cash and claimed back at 4(A)(3).', 1500);
await btn('Confirm').click(); await sleep(2500);
await caption(page, 'Confirm there were no IMS actions this month.', 'The IMS line turns confirmed.', 1500);
await btn('No IMS changes').click(); await sleep(2500);

await caption(page, 'Open ITC Position to see every kind of credit on its own line.', '4(A)(1) import ₹12,000 · 4(A)(3) reverse charge ₹1,000 · 4(A)(4) ISD ₹3,000 · 4(A)(5) two invoices ₹18,000. Net credit ₹34,000.', 1500);
await page.goto(`${BASE}/itc-position?client=${c.clientId}&period=102026`);
await page.getByText(/A\(1\) Import of goods/).first().waitFor({ timeout: 120_000 }); await sleep(1500);
await caption(page, 'Table 4, line by line, with the source of each.', 'Imports from the 2B, reverse charge from the books, ISD from the 2B, ordinary invoices from the 2B. Five portal checks pass.', 9000);
await page.mouse.wheel(0, 700); await sleep(1500);
await caption(page, 'The invoices below: each with its suggested treatment.', 'Claim suggested on all five. Nobody has decided yet: the suggestion stands, and the panel says so.', 7000);
await page.mouse.wheel(0, -700); await sleep(800);

await caption(page, 'Back to the case and into Outward.', 'Step 1: 3.1(a) is the B2B sales less the credit note; the export sits in 3.1(b).', 1500);
await openCase(page, c);
await btn(/Start filing/).click();
await btn(/Next · ITC/).waitFor({ timeout: 120_000 });
await caption(page, 'Outward: 3.1(a) ₹3,80,000 (B2B ₹4,00,000 less notes ₹20,000); IGST ₹36,000, CGST ₹16,200, SGST ₹16,200. 3.1(b) export ₹1,00,000, IGST ₹18,000. 3.1(d) reverse charge ₹20,000, IGST ₹1,000.', 'The breakdown adds back to 3.1(a): difference 0.', 9000);
await page.mouse.wheel(0, 500); await sleep(1200);
await caption(page, 'The credit note: say how much of it is against the export. None.', 'Entered as zeros: nothing moves to 3.1(b).', 1500);
await btn(/Enter, zeros included/).click(); await sleep(2500);
await caption(page, 'Table 5: no exempt, nil-rated or non-GST purchases.', 'Table 5 turns confirmed.', 1500);
await btn(/Confirm, zeros included/).click(); await sleep(2500);
await page.mouse.wheel(0, -500); await sleep(800);
await caption(page, 'Next · ITC.', 'Step 2: Table 4 as it will be filed.', 1500);
await btn(/Next · ITC/).click();
await btn(/Next · Review/).waitFor({ timeout: 120_000 });
await caption(page, 'ITC: A(1) ₹12,000 · A(3) ₹1,000 · A(4) ₹3,000 · A(5) ₹18,000 · net 4(C) ₹34,000.', 'Reverse-charge credit equals the 3.1(d) tax, as it must.', 8000);
await caption(page, 'Next · Review.', 'Step 3.', 1500);
await btn(/Next · Review/).click();
await btn(/Next · Offset/).waitFor({ timeout: 120_000 });
await caption(page, 'Review: our upload against the portal draft, line by line.', 'Sign-off pending.', 5000);
await btn('Mark reviewed').click(); await sleep(2500);
await caption(page, 'Next · Offset & pay.', 'Step 4: reverse charge is cash only; the rest is credit first.', 1500);
await btn(/Next · Offset/).click();
await btn(/Next · File/).waitFor({ timeout: 120_000 });
await caption(page, 'Offset: IGST ₹54,000 payable (3.1(a) ₹36,000 + export ₹18,000), CGST and SGST ₹16,200 each.', 'Credit: IGST ₹25,000, CGST ₹4,500, SGST ₹4,500. To cash: IGST ₹29,000, CGST ₹11,700, SGST ₹11,700, plus ₹1,000 reverse charge, cash only.', 9000);
await page.mouse.wheel(0, 500); await sleep(1200);
await caption(page, '6.2 · Paid in cash.', 'Reverse charge ₹1,000 on its own row. The cash ledger covers it all: shortfall 0, nothing to pay on a challan.', 7000);
await page.mouse.wheel(0, -500); await sleep(800);
await caption(page, 'Next · File.', 'Step 5: all blockers cleared.', 1500);
await btn(/Next · File/).click();
await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 120_000 });
await btn(/^File through AuditGlide/).click(); await sleep(3000);
await caption(page, 'You are filing: liability ₹87,400, of which reverse charge ₹1,000 in cash.', '₹34,000 from the credit ledger, ₹53,400 from the cash ledger. The same figures the payment will make.', 7000);
await caption(page, 'Save on the portal.', 'Step 1 done.', 1500);
await btn(/Save on the portal/).click(); await sleep(6000);
await caption(page, 'Pay and settle the liability.', 'The portal\'s liability agrees with ours on both rows: ordinary and reverse charge. Step 2 done.', 1500);
await btn(/Pay and settle/).click(); await sleep(6000);
await caption(page, 'Confirm the liability breakup.', 'Step 3 done.', 1500);
await btn(/Confirm the breakup/).click(); await sleep(6000);
await caption(page, 'Send the code, enter it, file.', 'ARN AA271026000002X.', 1500);
await btn(/Send the code/).click();
await page.getByLabel('Filing code').waitFor({ timeout: 60_000 }); await sleep(1500);
await page.getByLabel('Filing code').fill('123456'); await sleep(1000);
await btn(/^File$/).click();
await page.getByText(/AA271026000002X/).first().waitFor({ timeout: 120_000 }); await sleep(2500);
await caption(page, 'Filed.', 'The filed summary replaces the steps at once: ARN AA271026000002X. Liability ₹87,400 discharged: ₹34,000 from credit, ₹53,400 from cash. What closed, and what carries into November.', 9000);
await dumpText('GSTR-3B filed', 900);
await caption(page, 'Download the acknowledgement and computation.', 'One PDF for the client: the ARN, what was paid and from where, Table 3.1 and Table 4.', 1500);
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), btn(/Acknowledgement and computation/).click()]);
console.log('PDF', dl.suggestedFilename()); await sleep(3500);
await clearCaption(page);
await finish();
