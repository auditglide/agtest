/**
 * CA video 1 · GSTR-3B, a monthly regular return with a cash deposit before filing. The same journey as the
 * screen guide (guide-01.ts), for a CA filing on their own. The video has no sound, so every caption says what to
 * do and what to look at, AND the part of the screen it talks about is boxed in red, as in the PDF (2026-11-15).
 * Usage: DEMO_SCRATCH=... DEMO_OUT=... tsx demos/guide-video-01.ts   (scenario 1 freshly seeded)
 */
import { open, login, openCase, creds, caption as card, clearCaption, highlight, sleep, demoData, portal, snap, BASE, type Target } from './lib.js';
import { pick } from './flow.js';

const c = creds()['1']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000001X' });
const { page, finish } = await open('GSTR-3B_Monthly_regular_return_with_cash_deposit');
const btn = (name: RegExp | string) => page.getByRole('button', { name }).first();
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const CARD = '[class*="rounded-xl"],[class*="rounded-2xl"]';
const BANNER = '[class*="rounded-lg"],[class*="rounded-xl"]';
/** A caption, with what it talks about boxed on the screen. No target: nothing boxed (an overview). */
const say = async (doThis: string, look: string, ms = 5500, target: Target | null = null) => {
  await highlight(page, target).catch((e) => console.log('HIGHLIGHT MISSED', doThis.slice(0, 50), String(e).split('\n')[0]));
  // DEMO_FAST=1: a rehearsal at a tenth of the reading time, to find any box that will not draw before recording.
  await card(page, doThis, look, process.env.DEMO_FAST ? Math.round(ms / 10) : ms, ['Do this', 'What you see']);
};
const toTop = async () => { await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'smooth' })); await sleep(1000); };
const upstream = () => page.locator('[class*="rounded-xl"]', { hasText: 'Upstream work' }).last();
const lineName = (t: string) => upstream().getByText(t, { exact: true }).first();
const lineButton = (t: string, b: string) => lineName(t).locator(`xpath=ancestor::*[.//button[normalize-space()="${b}"]][1]`).getByRole('button', { name: b }).first();
const row = (t: string) => page.locator('tr', { hasText: t }).first();
const strip = () => btn(/Outward/);
const fail = async (e: unknown) => { console.error(e); try { await snap(page, 'video-01-failed'); await finish(); } catch { /* nothing */ } process.exit(1); };
process.on('uncaughtException', fail); process.on('unhandledRejection', fail);

await login(page, c);
await say('GSTR-3B for a monthly client, from the case to the ARN.', 'Sample client Ambar Foods Pvt Ltd, October 2026. IGST ₹50,000: ₹40,000 from the credit ledger and ₹10,000 in cash, ₹5,000 of it deposited before filing.', 7000);

// ── The case ─────────────────────────────────────────────────────────────────────────────────────────────
await say('Click My To-Do in the left menu, under Filing.', 'The cases assigned to you.', 3500, { at: page.getByTestId('nav-my-to-do').first() });
await page.getByTestId('nav-my-to-do').first().click(); await text('Ambar Foods Pvt Ltd').waitFor({ timeout: 60_000 }); await sleep(1200);
const todoRow = page.locator('tr', { hasText: 'Ambar Foods Pvt Ltd' }).first();
await say('Click the GSTR-3B case for October.', 'Ambar Foods Pvt Ltd · GSTR-3B · Oct 2026 · due 20 Nov 2026. The case opens.', 4500, { at: todoRow });
await todoRow.click();
// Wait for the case itself, not for an address: the address check matched nothing and cost 30 seconds of video.
await text('Ready to prepare').waitFor({ timeout: 60_000 }).catch(async () => { await page.goto(`${BASE}/cases/${c.caseId}`); await text('Ready to prepare').waitFor({ timeout: 60_000 }); });
await sleep(1200);
await say('Find the GSTR-3B card on the case.', 'Output tax ₹50,000 · ITC to use ₹40,000 · cash to find ₹5,000.', 5500, { at: text(/Ready to prepare/), closest: CARD });
await say('Click Open.', 'The GSTR-3B screen opens.', 3000, { at: btn('Open') });
await openCase(page, c); await sleep(1200);

// ── Upstream work ────────────────────────────────────────────────────────────────────────────────────────
await say('The GSTR-3B screen, opened from the case. Read Upstream work first.', 'One line for each thing the return is built from. A green tick is settled; an amber mark needs action: IMS, the credit decision on one purchase, and reverse charge.', 8500, { at: text('Upstream work', true), closest: CARD });
await say('"Used in" beside each line.', 'The table of this return the line\'s figures go into. Nothing is sent to the portal from here.', 5000, { at: upstream().getByText(/^Used in /).first() });
await say('GSTR-1: filed, as shown on the portal.', 'AuditGlide reads the filing status and the filed GSTR-1 from the portal the first time this screen opens, and shows when it was read.', 6500, { at: lineName('GSTR-1'), wide: 760 });
await say('Read Estimated this month, on the right.', 'Payable in cash ₹10,000. Already in the cash ledger ₹5,000. Deposit still needed ₹5,000.', 6500, { at: text('Estimated this month', true), closest: CARD });
await say('Credit decision on each purchase: click View on its line.', 'One purchase is undecided. ITC Position opens for this client and month.', 4500, { at: lineButton('Credit decision on each purchase', 'View') });
await lineButton('Credit decision on each purchase', 'View').click();
await text(/Table 4 as it will go into GSTR-3B/).waitFor({ timeout: 120_000 }); await sleep(1500);
await say('ITC Position, opened from View.', 'Table 4 is the sum of the decision on each purchase. Nothing in it is typed.', 5500, { at: text('Table 4 as it will go into GSTR-3B', true), closest: CARD });
await say('Open actions: 1.', 'One purchase has no decision yet.', 4000, { at: text(/^Open actions$/i), closest: CARD });
await say('Scroll down to Invoices and tick the purchase.', 'Hari Packaging, HP/1042, ₹30,000. Our suggestion: Claim.', 4500, { at: row('HP/1042') });
await pick(page, 'HP/1042'); await sleep(600);
await say('Click Claim.', 'The decision for every ticked purchase.', 3500, { at: page.getByRole('button', { name: 'Claim', exact: true }) });
// Wait for the decision to show, not for the page to go quiet: this page never does, and that cost a minute of video.
await page.getByRole('button', { name: 'Claim', exact: true }).first().click(); await text(/1 of 1 decided/).waitFor({ timeout: 30_000 }); await sleep(1500);
await say('Claimed.', 'The purchase reads Claim, decided. Table 4 above re-sums from it.', 4500, { at: row('HP/1042') });
await toTop();
await say('Click Back to GSTR-3B, at the top.', 'Every purchase is decided: open actions 0.', 4000, { at: page.getByRole('link', { name: 'Back to GSTR-3B' }) });
await page.getByRole('link', { name: 'Back to GSTR-3B' }).click(); await btn(/Start filing/).waitFor({ timeout: 90_000 }); await sleep(1200);
await say('Back on the GSTR-3B screen.', 'Credit decision on each purchase is ticked.', 4000, { at: lineName('Credit decision on each purchase'), wide: 760 });
await say('IMS: click No IMS changes.', 'No IMS action was taken this month. If there was, click Done on the portal instead; the line then waits for the regenerated 2B.', 6500, { at: btn('No IMS changes'), also: btn('Done on the portal') });
await btn('No IMS changes').click(); await sleep(2000);
await say('IMS is ticked.', 'No IMS changes, confirmed with the time.', 3500, { at: lineName('IMS for the month'), wide: 760 });
await say('Reverse-charge purchases: click Confirm on its line.', 'A window opens with the figures from the books: none this month.', 4500, { at: lineButton('Reverse-charge purchases', 'Confirm') });
await lineButton('Reverse-charge purchases', 'Confirm').click(); await text('Confirm reverse-charge purchases', true).waitFor(); await sleep(1200);
const dialog = page.getByRole('dialog');
await say('Taxable value and tax by head.', 'Used in 3.1(d) and 4(A)(3). Leave the zeros, or type the real figures if the books missed a reverse-charge purchase.', 6000, { at: dialog.getByText('Taxable value', { exact: true }), also: dialog.getByText(/^Total tax/) });
await say('Click Confirm.', 'The window closes.', 3000, { at: dialog.getByRole('button', { name: 'Confirm' }) });
await dialog.getByRole('button', { name: 'Confirm' }).click(); await sleep(2200);
await say('Every line is settled.', 'Reverse-charge purchases: Confirmed as nil.', 4500, { at: text('Upstream work', true), closest: CARD });
await say('Click Start filing.', 'Five steps follow: Outward, ITC, Review, Offset and pay, File.', 4000, { at: btn(/Start filing/) });
await btn(/Start filing/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1200);

// ── Step 1 · Outward ─────────────────────────────────────────────────────────────────────────────────────
await say('The five steps, opened by Start filing.', 'A step is ticked once it is finished. Click any step to open it.', 5000, { at: strip(), wide: 900 });
await say('Step 1, Outward: Table 3.1, read from the filed GSTR-1 and 1A, and locked.', '3.1(a): taxable ₹2,77,778, IGST ₹50,000. Only 3.1(d) comes from the books.', 7000, { at: text(/3\.1 · Outward and reverse-charge/), closest: CARD });
await say('What 3.1(a) is made of.', 'B2B invoices ₹2,77,778 taxable, ₹50,000 tax. The total matches 3.1(a): difference 0.', 5500, { at: text('What 3.1(a) is made of', true), closest: CARD });
await say('Table 5: no exempt, nil-rated or non-GST purchases. Click Confirm, zeros included.', 'Table 5 is confirmed and Outward is ticked.', 5000, { at: text(/5 · Exempt, nil-rated/), closest: CARD });
await btn(/Confirm, zeros included/).click(); await sleep(2500);
await say('Click Next · ITC.', 'Step 2 opens.', 3000, { at: btn(/Next · ITC/) });
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1200);

// ── Step 2 · ITC ─────────────────────────────────────────────────────────────────────────────────────────
await say('Step 2, ITC: Table 4, from the decision on each purchase.', '4(A)(5) ₹30,000. Nothing reversed in 4(B). Net 4(C) ₹30,000.', 7000, { at: text('4 · Eligible ITC', true), closest: CARD });
await say('The portal\'s checks on Table 4.', '6 of 6 pass.', 4000, { at: text('Portal will check', true), closest: CARD });
await say('2B against credit claimed.', 'October: ₹30,000 in the 2B, ₹30,000 claimed. Within 2B.', 5500, { at: text('2B vs ITC claimed', true), closest: CARD });
await say('Click Next · Review.', 'Step 3 opens.', 3000, { at: btn(/Next · Review/) });
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await toTop();

// ── Step 3 · Review ──────────────────────────────────────────────────────────────────────────────────────
await say('Step 3, Review: what will be saved against the portal\'s auto-draft.', '"We changed" on 3.1(a), 4A and 4C: the draft has them at 0.', 7000, { at: text('Upload summary', true), closest: CARD });
await say('Notice risk.', 'GSTR-1 against 3B and credit against 2B: clear.', 4500, { at: page.getByText('Notice risk', { exact: true }).nth(1), closest: CARD });
await say('Click Mark reviewed.', 'The review is recorded with the time. A figure changed later means reviewing again.', 5000, { at: btn('Mark reviewed') });
await btn('Mark reviewed').click(); await sleep(2500);
await say('When the client approves, click how they approved.', 'WhatsApp, Email, Phone or In person.', 4500, { at: btn('WhatsApp'), also: btn('In person') });
await say('Click Next · Offset & pay.', 'Step 4 opens: credit first, then cash.', 3500, { at: btn(/Next · Offset/) });
await btn(/Next · Offset/).click(); await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(1500);

// ── Step 4 · Offset and pay ──────────────────────────────────────────────────────────────────────────────
await say('Step 4, Offset and pay: 6.1.', 'IGST ₹50,000: ₹40,000 through credit, ₹30,000 this month and ₹10,000 opening. ₹10,000 to cash.', 7500, { at: text('6.1 · ITC utilisation', true), closest: CARD });
await say('Cash shortfall ₹5,000.', 'Filing opens when it is 0.', 4500, { at: text(/Cash shortfall ₹5,000/), closest: BANNER });
await say('6.2, paid in cash.', 'Cash needed ₹10,000 · in the ledger ₹5,000 · short ₹5,000.', 6000, { at: row('Other than RCM, from the grid'), also: row('Short on tax') });
await say('The challan, on the right.', 'Challan PMT-06: ₹5,000 IGST.', 4500, { at: text(/Challan · PMT-06/), closest: CARD });
await say('Click Pay on the GST portal.', 'The portal\'s payment page opens in a new tab: create and pay the ₹5,000 challan there, then come back to this tab. Here it is paid.', 7000, { at: btn('Pay on the GST portal') });
demoData('deposit 1 5000');
await say('Back in AuditGlide, click Refresh ledgers.', 'The ledgers are read again from the portal.', 3500, { at: btn('Refresh ledgers') });
await btn('Refresh ledgers').click();
await text(/Nothing to pay/).waitFor({ timeout: 60_000 }); await sleep(1200);
await say('The deposit is in.', 'Cash ledger, tax ₹10,000.', 4500, { at: text(/^Ledgers$/), closest: CARD });
await say('Shortfall 0.', 'Nothing to pay. Offset and pay is ticked.', 4500, { at: text(/Cash shortfall is 0/), closest: BANNER });
await say('Click Next · File.', 'Step 5 opens.', 3000, { at: btn(/Next · File/) });
await btn(/Next · File/).click(); await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 90_000 }); await sleep(1200);

// ── Step 5 · File ────────────────────────────────────────────────────────────────────────────────────────
await say('Upload preference: click File through AuditGlide.', 'We save, pay and file on the portal; the authorised signatory approves with a code. Or download the JSON and file on the portal yourself.', 7000, { at: text('Upload preference', true), closest: CARD });
await btn(/^File through AuditGlide/).click(); await sleep(1200);
await say('Read You are filing.', 'Liability ₹50,000: ₹40,000 from credit, ₹10,000 from cash.', 5500, { at: text('You are filing', true), closest: CARD });
await say('Tax liability breakup.', 'All of it is this period. For an earlier period, type the month and the heads, then click Add an earlier period.', 6000, { at: text('Tax liability breakup', true), closest: CARD });
await say('Click Save on the portal.', 'Step 1 is ticked once the portal confirms the save.', 3500, { at: btn(/Save on the portal/) });
await btn(/Save on the portal/).click(); await text(/Pay and settle/).first().waitFor(); await sleep(5000);
await say('Click Pay and settle.', 'The portal\'s liability agrees with ours; the credit and the cash are set off.', 4000, { at: btn(/Pay and settle/) });
await btn(/Pay and settle/).click(); await sleep(5500);
await say('Click Confirm the breakup.', 'The breakup as the portal shows it.', 3500, { at: btn(/Confirm the breakup/) });
await btn(/Confirm the breakup/).click(); await btn(/Send the code/).waitFor({ timeout: 90_000 }); await sleep(1500);
await say('Three steps ticked, each with its time.', 'Saved, paid and settled, breakup confirmed.', 5000, { at: text('Save GSTR-3B', true), also: text('Confirm the liability breakup', true), wide: 780 });
await say('Click Send the code.', 'The authorised signatory receives a 6-digit code on the registered mobile and email.', 4500, { at: btn(/Send the code/) });
await btn(/Send the code/).click(); await page.getByLabel('Filing code').waitFor({ timeout: 60_000 }); await sleep(1200);
await say('Type the code the signatory read out.', 'Six digits.', 3500, { at: page.getByLabel('Filing code') });
await page.getByLabel('Filing code').fill('123456'); await sleep(800);
await say('Click File.', 'The return is filed on the portal, and this screen changes to the filed summary.', 3500, { at: btn(/^File$/) });
await btn(/^File$/).click();
await text(/GSTR-3B filed/).waitFor({ timeout: 120_000 }); await sleep(1800);

// ── Filed ────────────────────────────────────────────────────────────────────────────────────────────────
await say('Filed, with the ARN.', 'Filed on the portal; the ARN is on the right.', 5500, { at: text(/GSTR-3B filed for/), closest: CARD });
await say('How the liability was paid.', '₹50,000 discharged: ₹40,000 from credit, ₹10,000 from cash.', 5500, { at: text(/Liability discharged/i), also: text(/Negative liability used/i), closest: CARD });
await say('The case status.', 'Completed - Pending Verification.', 4000, { at: text(/Completed - Pending Verification/) });
await say('Click Acknowledgement and computation (PDF) to download it for the client.', 'The ARN, how the liability was paid, Table 3.1 and Table 4.', 4000, { at: btn(/Acknowledgement and computation/) });
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), btn(/Acknowledgement and computation/).click()]);
console.log('PDF', dl.suggestedFilename()); await sleep(2500);
await say('What carries forward.', 'GSTR-1 for November opens on the 1st. The two buttons open ITC Position for October or for November.', 6500, { at: text('Carried forward', true), closest: CARD });
await clearCaption(page);
console.log('video', await finish());
