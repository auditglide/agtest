/**
 * CA video 2 · GSTR-3B, a monthly return with reverse charge, imports and ISD credit. The same journey as the screen
 * guide (guide-02.ts). No sound: every caption says what to do and what to look at, and the part of the screen it
 * talks about is boxed in red, as in the PDF.
 * Usage: DEMO_SCRATCH=... DEMO_OUT=... tsx demos/guide-video-02.ts   (scenario 2 freshly seeded; DEMO_FAST=1 to rehearse)
 */
import { open, login, openCase, creds, caption as card, clearCaption, highlight, sleep, portal, snap, BASE, type Target } from './lib.js';
import { pick } from './flow.js';

const c = creds()['2']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000002X' });
const { page, finish } = await open('GSTR-3B_Monthly_return_with_reverse_charge_imports_and_ISD_credit');
const btn = (name: RegExp | string) => page.getByRole('button', { name }).first();
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const CARD = '[class*="rounded-xl"],[class*="rounded-2xl"]';
const BANNER = '[class*="rounded-lg"],[class*="rounded-xl"]';
const say = async (doThis: string, look: string, ms = 5500, target: Target | null = null) => {
  await highlight(page, target).catch((e) => console.log('HIGHLIGHT MISSED', doThis.slice(0, 50), String(e).split('\n')[0]));
  await card(page, doThis, look, process.env.DEMO_FAST ? Math.round(ms / 10) : ms, ['Do this', 'What you see']);
};
const toTop = async () => { await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(1000); };
const upstream = () => page.locator('[class*="rounded-xl"]', { hasText: 'Upstream work' }).last();
const lineName = (t: string) => upstream().getByText(t, { exact: true }).first();
const lineButton = (t: string, b: string) => lineName(t).locator(`xpath=ancestor::*[.//button[normalize-space()="${b}"]][1]`).getByRole('button', { name: b }).first();
const row = (t: string) => page.locator('tr', { hasText: t }).first();
const headRow = (h: string) => page.locator('tbody tr').filter({ has: page.locator('td:first-child', { hasText: new RegExp(`^${h}$`) }) }).first();
const strip = () => btn(/Outward/);
const fail = async (e: unknown) => { console.error(e); try { await snap(page, 'video-02-failed'); await finish(); } catch { /* nothing */ } process.exit(1); };
process.on('uncaughtException', fail); process.on('unhandledRejection', fail);

await login(page, c);
await say('GSTR-3B for a month with reverse charge, imports and ISD credit.', 'Sample client Orbit Polymers Pvt Ltd, October 2026. Liability ₹87,400, of which ₹1,000 reverse charge in cash: ₹34,000 from credit, ₹53,400 from a cash ledger that already holds enough.', 8000);

// ── The case ─────────────────────────────────────────────────────────────────────────────────────────────
await say('Click My To-Do in the left menu, under Filing.', 'The cases assigned to you.', 3500, { at: page.getByTestId('nav-my-to-do').first() });
await page.getByTestId('nav-my-to-do').first().click(); await text('Orbit Polymers Pvt Ltd').waitFor({ timeout: 60_000 }); await sleep(1200);
const todoRow = row('Orbit Polymers Pvt Ltd');
await say('Click the GSTR-3B case for October.', 'Orbit Polymers Pvt Ltd · GSTR-3B · Oct 2026 · due 20 Nov 2026. The case opens.', 4500, { at: todoRow });
await todoRow.click();
await text('Ready to prepare').waitFor({ timeout: 60_000 }).catch(async () => { await page.goto(`${BASE}/cases/${c.caseId}`); await text('Ready to prepare').waitFor({ timeout: 60_000 }); });
await sleep(1200);
await say('Click Open on the GSTR-3B card.', 'The GSTR-3B screen opens.', 3500, { at: btn('Open') });
await openCase(page, c); await sleep(1200);

// ── Upstream work ────────────────────────────────────────────────────────────────────────────────────────
await say('The GSTR-3B screen. Read Upstream work first.', 'Three lines need action: IMS, the credit decision on five purchases, and the reverse-charge freight bill.', 7000, { at: text('Upstream work', true), closest: CARD });
await say('Estimated this month.', 'Reverse charge shows ₹0 until it is confirmed. The cash ledger holds ₹54,000: no deposit needed.', 6000, { at: text('Estimated this month', true), closest: CARD });
await say('Credit decision on each purchase: click View on its line.', 'Five purchases are undecided. ITC Position opens for this client and month.', 4500, { at: lineButton('Credit decision on each purchase', 'View') });
await lineButton('Credit decision on each purchase', 'View').click();
await text(/Table 4 as it will go into GSTR-3B/).waitFor({ timeout: 120_000 }); await sleep(1500);
await say('ITC Position, opened from View.', 'ITC as per 2B ₹33,000: ordinary ₹18,000, imports ₹12,000, ISD ₹3,000.', 6000, { at: text(/^ITC as per 2B$/i), closest: CARD });
await say('Reverse-charge credit, from the books.', 'RCM ITC ₹1,000: the freight bill.', 4500, { at: text(/^RCM ITC$/i), closest: CARD });
await say('Table 4(A): each kind of credit on its own line.', 'Imports, reverse charge, ISD and ordinary credit, each with its source.', 6000, { at: row('A(1) Import of goods'), also: row('A(5) All other credit') });
await say('Scroll down to Invoices.', 'Five purchases: two invoices, the unregistered freight bill under reverse charge, the bill of entry and the ISD credit. Our suggestion on each: Claim.', 7000, { at: row('CR/881'), also: row('ISD/14') });
await say('Tick all five.', 'Each purchase is ticked.', 2500, { at: row('CR/881'), also: row('ISD/14') });
for (const d of ['CR/881', 'HP/2210', 'FRT/77', '7654321', 'ISD/14']) await pick(page, d);
await sleep(600);
await say('Click Claim.', 'The decision for every ticked purchase.', 3500, { at: page.getByRole('button', { name: 'Claim', exact: true }) });
await page.getByRole('button', { name: 'Claim', exact: true }).first().click(); await text(/5 of 5 decided/).waitFor({ timeout: 30_000 }); await sleep(1500);
await say('Claimed.', '5 of 5 decided.', 3500, { at: text(/5 of 5 decided/) });
await toTop();
await say('Click Back to GSTR-3B, at the top.', 'Back to the GSTR-3B screen.', 3500, { at: page.getByRole('link', { name: 'Back to GSTR-3B' }) });
await page.getByRole('link', { name: 'Back to GSTR-3B' }).click(); await btn(/Start filing/).waitFor({ timeout: 90_000 }); await sleep(1200);
await say('IMS: click No IMS changes.', 'No IMS action was taken this month. If there was, click Done on the portal instead.', 5000, { at: btn('No IMS changes'), also: btn('Done on the portal') });
await btn('No IMS changes').click(); await sleep(2000);
await say('Reverse-charge purchases: click Confirm on its line.', 'The purchase register shows ₹20,000 taxable, ₹1,000 tax.', 4500, { at: lineButton('Reverse-charge purchases', 'Confirm') });
await lineButton('Reverse-charge purchases', 'Confirm').click(); await text('Confirm reverse-charge purchases', true).waitFor(); await sleep(1200);
const dialog = page.getByRole('dialog');
await say('The figures from the books.', 'Taxable ₹20,000, IGST ₹1,000. Used in 3.1(d) and 4(A)(3). Change them if the register is wrong or incomplete.', 6500, { at: dialog.getByText('Taxable value', { exact: true }), also: dialog.getByText(/^Total tax/) });
await say('Click Confirm.', 'The window closes.', 3000, { at: dialog.getByRole('button', { name: 'Confirm' }) });
await dialog.getByRole('button', { name: 'Confirm' }).click(); await sleep(2200);
await say('Every line is settled.', 'Reverse charge now counts in the estimate: payable in cash ₹53,400, all of it already in the cash ledger.', 6000, { at: text('Estimated this month', true), closest: CARD });
await say('Click Start filing.', 'Five steps follow.', 3000, { at: btn(/Start filing/) });
await btn(/Start filing/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1200);

// ── Step 1 · Outward ─────────────────────────────────────────────────────────────────────────────────────
await say('Step 1, Outward: 3.1(a).', '₹3,80,000 taxable: IGST ₹36,000, CGST and SGST ₹16,200 each, after the credit note.', 6500, { at: row('(a) Outward taxable') });
await say('3.1(b): the export.', '₹1,00,000 with IGST ₹18,000.', 4500, { at: row('(b) Zero rated') });
await say('3.1(d): the freight bill as confirmed.', '₹20,000 with IGST ₹1,000, from the books.', 4500, { at: row('(d) Inward supplies liable to reverse charge') });
await say('What 3.1(a) is made of.', 'B2B ₹4,00,000 less the credit note ₹20,000. Difference 0.', 5000, { at: text('What 3.1(a) is made of', true), closest: CARD });
await say('Notes against exports: none of the credit note is against the export.', 'Click Enter, zeros included.', 5000, { at: text('Notes against exports or SEZ supplies', true), closest: CARD });
await btn(/Enter, zeros included/).click(); await sleep(2000);
await say('Table 5: no exempt, nil-rated or non-GST purchases.', 'Click Confirm, zeros included. Outward is ticked.', 4500, { at: text(/5 · Exempt, nil-rated/), closest: CARD });
await btn(/Confirm, zeros included/).click(); await sleep(2500);
await say('Click Next · ITC.', 'Step 2 opens.', 3000, { at: btn(/Next · ITC/) });
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1200);

// ── Step 2 · ITC ─────────────────────────────────────────────────────────────────────────────────────────
await say('Step 2, ITC: 4(A)(1) imports.', 'The bill of entry, ₹12,000, from the 2B.', 4500, { at: row('A(1) Import of goods') });
await say('4(A)(3) reverse charge.', '₹1,000 from the books, equal to 3.1(d).', 4500, { at: row('A(3) Inward supplies liable to reverse charge') });
await say('4(A)(4) ISD.', 'The head office credit, ₹3,000, from the 2B.', 4500, { at: row('A(4) Inward supplies from ISD') });
await say('4(A)(5) all other ITC.', 'The two invoices, ₹18,000.', 4500, { at: row('A(5) All other ITC') });
await say('4(C) net ITC.', '₹34,000: IGST ₹25,000, CGST and SGST ₹4,500 each.', 5000, { at: row('C · Net ITC available') });
await say('2B against credit claimed.', '₹33,000 against ₹33,000: within 2B. Reverse charge is claimed from the books, so it is not compared with the 2B.', 7000, { at: text('2B vs ITC claimed', true), closest: CARD });
await say('Click Next · Review.', 'Step 3 opens.', 3000, { at: btn(/Next · Review/) });
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await toTop();

// ── Step 3 · Review ──────────────────────────────────────────────────────────────────────────────────────
await say('Step 3, Review: notice risk.', 'GSTR-1 against 3B, credit against 2B, reverse charge paid against reverse charge claimed: all clear.', 6500, { at: page.getByText('Notice risk', { exact: true }).nth(1), closest: CARD });
await say('The upload summary.', 'The portal\'s auto-draft against what will be saved.', 5000, { at: text('Upload summary', true), closest: CARD });
await say('Click Mark reviewed.', 'The review is recorded with the time.', 4000, { at: btn('Mark reviewed') });
await btn('Mark reviewed').click(); await sleep(2500);
await say('Click Next · Offset & pay.', 'Step 4 opens: credit first, then cash.', 3500, { at: btn(/Next · Offset/) });
await btn(/Next · Offset/).click(); await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(1500);

// ── Step 4 · Offset and pay ──────────────────────────────────────────────────────────────────────────────
await say('Step 4, Offset and pay: IGST.', '₹54,000 payable: ₹25,000 through IGST credit, ₹29,000 to cash.', 6000, { at: headRow('IGST') });
await say('CGST and SGST.', '₹16,200 each: ₹4,500 through credit, ₹11,700 to cash.', 5500, { at: headRow('CGST'), also: headRow('SGST') });
await say('6.2: reverse charge.', '₹1,000 IGST, paid in cash only, never from credit.', 5000, { at: row('RCM and s.9(5)') });
await say('The cash ledger covers it.', 'Cash ledger IGST ₹30,000, CGST and SGST ₹12,000 each. Shortfall 0.', 5500, { at: row('Cash ledger balance, tax'), also: row('Shortfall, all heads') });
await toTop();
await say('Nothing to pay on a challan.', 'Offset and pay is ticked.', 4500, { at: text(/Challan · PMT-06/), closest: CARD });
await say('Click Next · File.', 'Step 5 opens.', 3000, { at: btn(/Next · File/) });
await btn(/Next · File/).click(); await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 90_000 }); await sleep(1200);

// ── Step 5 · File ────────────────────────────────────────────────────────────────────────────────────────
await say('Upload preference: click File through AuditGlide.', 'We save, pay and file on the portal; the authorised signatory approves with a code.', 5500, { at: text('Upload preference', true), closest: CARD });
await btn(/^File through AuditGlide/).click(); await sleep(1200);
await say('Read You are filing.', 'Liability ₹87,400, of which ₹1,000 reverse charge in cash. ₹34,000 from credit, ₹53,400 from the cash ledger.', 6500, { at: text('You are filing', true), closest: CARD });
await say('Click Save on the portal.', 'Step 1 is ticked once the portal confirms the save.', 3500, { at: btn(/Save on the portal/) });
await btn(/Save on the portal/).click(); await text(/Pay and settle/).first().waitFor(); await sleep(5000);
await say('Click Pay and settle.', 'The credit and the cash are set off, reverse charge included.', 4000, { at: btn(/Pay and settle/) });
await btn(/Pay and settle/).click(); await sleep(5500);
await say('Click Confirm the breakup.', 'The breakup as the portal shows it.', 3500, { at: btn(/Confirm the breakup/) });
await btn(/Confirm the breakup/).click(); await btn(/Send the code/).waitFor({ timeout: 90_000 }); await sleep(1500);
await say('Click Send the code.', 'The authorised signatory receives a 6-digit code on the registered mobile and email.', 4500, { at: btn(/Send the code/) });
await btn(/Send the code/).click(); await page.getByLabel('Filing code').waitFor({ timeout: 60_000 }); await sleep(1200);
await say('Type the code the signatory read out.', 'Six digits.', 3500, { at: page.getByLabel('Filing code') });
await page.getByLabel('Filing code').fill('123456'); await sleep(800);
await say('Click File.', 'The return is filed, and this screen changes to the filed summary.', 3500, { at: btn(/^File$/) });
await btn(/^File$/).click();
await text(/GSTR-3B filed/).waitFor({ timeout: 120_000 }); await sleep(1800);

// ── Filed ────────────────────────────────────────────────────────────────────────────────────────────────
await say('Filed, with the ARN.', 'Filed on the portal; the ARN is on the right.', 5500, { at: text(/GSTR-3B filed for/), closest: CARD });
await say('How the liability was paid.', '₹87,400 discharged: ₹34,000 from credit, ₹53,400 from cash.', 5500, { at: text(/Liability discharged/i), also: text(/Negative liability used/i), closest: CARD });
await say('Click Acknowledgement and computation (PDF) to download it for the client.', 'The ARN, how the liability was paid, Table 3.1 and Table 4.', 4000, { at: btn(/Acknowledgement and computation/) });
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), btn(/Acknowledgement and computation/).click()]);
console.log('PDF', dl.suggestedFilename()); await sleep(2500);
await say('What carries forward.', 'The two buttons open ITC Position for October or for November.', 5500, { at: text('Carried forward', true), closest: CARD });
await clearCaption(page);
console.log('video', await finish());
