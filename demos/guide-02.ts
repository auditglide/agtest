/**
 * CA screen guide 2 · GSTR-3B, a monthly return with reverse charge, imports and ISD credit.
 * Sample: Orbit Polymers Pvt Ltd, October 2026. Sales within and outside the state, an export and a credit note;
 * credit from two invoices, a bill of entry and an ISD distribution; a freight bill from an unregistered
 * transporter under reverse charge. Liability ₹87,400 (₹1,000 reverse charge, cash only); ₹34,000 from credit and
 * ₹53,400 from a cash ledger that already holds enough.
 * Every page says how it was reached, and every action says what to click (the user's standing rule, 2026-11-15).
 * Usage: DEMO_SCRATCH=... GUIDE_OUT=... tsx demos/guide-02.ts   (scenario 2 freshly seeded)
 */
import { creds, login, openCase, portal, sleep, BASE } from './lib.js';
import { pick } from './flow.js';
import { openGuide, btnOf, CARD, BANNER, type GuideMeta } from './guide-lib.js';

const c = creds()['2']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000002X' });

export const meta: GuideMeta = {
  file: 'GSTR-3B_Monthly_return_with_reverse_charge_imports_and_ISD_credit',
  title: 'GSTR-3B: monthly return with reverse charge, imports and ISD credit',
  subtitle: 'Screen guide for CA firms · AuditGlide · 15 November 2026',
  sample: 'Shown for a sample client, Orbit Polymers Pvt Ltd, October 2026: sales within and outside the state, an export and a credit note; credit from two invoices, a bill of entry and an ISD distribution; a freight bill from an unregistered transporter under reverse charge. Liability ₹87,400, of which ₹1,000 reverse charge is paid in cash; ₹34,000 from the credit ledger and ₹53,400 from the cash ledger, which already holds enough.',
  footer: 'GSTR-3B monthly return with reverse charge, imports and ISD credit · screen guide',
  parts: [
    { id: 'A', title: 'Open the client\'s GSTR-3B', lead: 'From My To-Do to the month\'s GSTR-3B screen.' },
    { id: 'B', title: 'Clear the checks before filing', lead: 'The credit decision on each of five purchases of four kinds in ITC Position, IMS, and the reverse-charge freight bill.' },
    { id: 'C', title: 'Step 1 · Outward supplies', lead: '3.1(a) after the credit note, the export in 3.1(b), reverse charge in 3.1(d), the notes against exports, and Table 5.' },
    { id: 'D', title: 'Step 2 · Eligible ITC', lead: 'Each kind of credit on its own line of Table 4: imports, reverse charge, ISD and ordinary invoices.' },
    { id: 'E', title: 'Step 3 · Review and sign-off', lead: 'What will be saved against the portal\'s auto-draft, and the sign-off.' },
    { id: 'F', title: 'Step 4 · Offset and pay', lead: 'Credit is set off first; reverse charge is paid in cash only. The cash ledger already covers the rest, so no challan is needed.' },
    { id: 'G', title: 'Step 5 · File on the portal', lead: 'Save, pay and settle, confirm the breakup, and file with the code the authorised signatory receives.' },
    { id: 'H', title: 'The filed return', lead: 'The ARN, how the liability was paid, and the PDF for the client.' },
  ],
};

const { page, cap, finish } = await openGuide(process.env.GUIDE_OUT!, meta);
const btn = (n: RegExp | string) => btnOf(page, n);
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const fail = async (e: unknown) => { console.error(e); await page.screenshot({ path: `${process.env.GUIDE_OUT}/FAILED.png` }).catch(() => undefined); await finish(); process.exit(1); };
process.on('unhandledRejection', fail);
const upstream = () => page.locator(CARD.split(',')[0]!, { hasText: 'Upstream work' }).last();
const lineName = (t: string) => upstream().getByText(t, { exact: true }).first();
const lineButton = (t: string, b: string) => lineName(t).locator(`xpath=ancestor::*[.//button[normalize-space()="${b}"]][1]`).getByRole('button', { name: b }).first();
const row = (t: string) => page.locator('tr', { hasText: t }).first();
const PURCHASES = ['CR/881', 'HP/2210', 'FRT/77', '7654321', 'ISD/14'];
/** A body row whose first cell is exactly this head: the column header row also contains "IGST". */
const headRow = (h: string) => page.locator('tbody tr').filter({ has: page.locator('td:first-child', { hasText: new RegExp(`^${h}$`) }) }).first();

// ── Part A ───────────────────────────────────────────────────────────────────────────────────────────────
await login(page, c);
await page.goto(`${BASE}/todo`); await text('Orbit Polymers Pvt Ltd').waitFor({ timeout: 60_000 }); await sleep(1500);
const todoRow = row('Orbit Polymers Pvt Ltd');
await cap({ part: 'A', title: 'Find the case in My To-Do', full: true,
  from: 'Sign in to AuditGlide, then click My To-Do in the left menu, under Filing.',
  marks: [
    { at: page.getByTestId('nav-my-to-do'), text: 'My To-Do: the cases assigned to you.', pad: 4 },
    { at: btnOf(page, 'Current Month'), also: btnOf(page, 'Custom Range'), text: 'The month the cases fall in. Current Month shows cases created or due this month.' },
    { at: page.getByPlaceholder(/Client name, compliance type/), also: text(/^Select clients/), text: 'Search by client, compliance type or period.' },
    { at: todoRow, text: 'Click the case to open it. Here: Orbit Polymers Pvt Ltd, GSTR-3B for Oct 2026.' },
  ] });
await todoRow.click();
await text('Ready to prepare').waitFor({ timeout: 60_000 }).catch(async () => { await page.goto(`${BASE}/cases/${c.caseId}`); await text('Ready to prepare').waitFor({ timeout: 60_000 }); });
await sleep(1500);
await cap({ part: 'A', title: 'The case and its GSTR-3B card',
  from: 'Click the case in My To-Do (previous page).',
  marks: [
    { at: text('Status', true), closest: CARD, text: 'The case status. Filing the return moves it to Completed - Pending Verification.' },
    { at: text(/Ready to prepare/), closest: CARD, text: 'The month\'s GSTR-3B: ready to prepare, and how many lines need a look.' },
    { at: text(/^Output tax/), also: text(/^Cash to find/), text: 'Output tax, ITC to use and the cash still to find, from what has been read so far.' },
    { at: btn('Open'), text: 'Click Open to go to the GSTR-3B screen.' },
  ] });

// ── Part B ───────────────────────────────────────────────────────────────────────────────────────────────
await openCase(page, c); await sleep(1500);
await cap({ part: 'B', title: 'The GSTR-3B screen',
  from: 'Click Open on the case\'s GSTR-3B card (previous page).',
  marks: [
    { at: text(/Period · Due/i), closest: CARD, text: 'The client, the return, the month and its due date.' },
    { at: btn(/Start filing/), text: 'Start filing opens the five filing steps. Settle the lines below first.' },
    { at: text('Upstream work', true), closest: CARD, text: 'What the return is built from, one line each. A green tick is settled; an amber mark needs action.' },
    { at: upstream().getByText(/^Used in /).first(), text: '"Used in" names the table of this return the line\'s figures go into. Nothing is sent to the portal from here.' },
    { at: text('Estimated this month', true), closest: CARD, text: 'The month from what has been read. Reverse charge shows ₹0 until it is confirmed below. The cash ledger holds ₹54,000, so no deposit is needed.' },
  ] });
await cap({ part: 'B', title: 'Settle each open line', scrollTo: text('Upstream work', true), top: 100,
  from: 'Same screen, scrolled to the Upstream work card.',
  marks: [
    { at: lineName('GSTR-1'), wide: 760, text: 'GSTR-1: filed, as shown on the portal. AuditGlide reads the filing status and the filed GSTR-1 from the portal the first time this screen opens, then uses that copy.' },
    { at: btn('No IMS changes'), also: btn('Done on the portal'), text: 'IMS: click one of the two buttons. No IMS changes if nothing was accepted, rejected or kept pending this month; Done on the portal if it was.' },
    { at: lineName('GSTR-2B'), wide: 760, text: 'GSTR-2B: read, with ₹33,000 of credit: invoices, imports and ISD.' },
    { at: lineButton('Credit decision on each purchase', 'View'), text: 'Five purchases have no credit decision. Click View to decide them in ITC Position.' },
    { at: lineButton('Reverse-charge purchases', 'Confirm'), text: 'Reverse-charge purchases: the purchase register shows ₹20,000 taxable, ₹1,000 tax. Click Confirm to check it.' },
    { at: lineName('Credit and cash ledgers'), wide: 760, text: 'The credit and cash ledgers, read from the portal. The offset and the challan use them.' },
  ] });

await lineButton('Credit decision on each purchase', 'View').click();
await text(/Table 4 as it will go into GSTR-3B/).waitFor({ timeout: 120_000 }); await sleep(2000);
await cap({ part: 'B', title: 'ITC Position: every kind of credit',
  from: 'Click View on the "Credit decision on each purchase" line of the GSTR-3B screen (previous page). ITC Position is also in the left menu, under Reconciliation.',
  marks: [
    { at: page.getByRole('link', { name: 'Back to GSTR-3B' }), text: 'Back to GSTR-3B returns to the GSTR-3B screen.' },
    { at: text(/^ITC as per 2B$/i), closest: CARD, text: 'The 2B: ordinary ₹18,000, imports ₹12,000, ISD ₹3,000.' },
    { at: text(/^RCM ITC$/i), closest: CARD, text: 'Reverse-charge credit from the books: ₹1,000.' },
    { at: text(/^Open actions$/i), closest: CARD, text: 'Purchases with no decision yet: 5.' },
    { at: row('A(1) Import of goods'), also: row('A(5) All other credit'), text: 'Table 4(A): imports, reverse charge, ISD and ordinary credit each on their own line, with the source beside each.' },
    { at: text('Checks the portal will make', true), closest: CARD, text: 'The checks the portal makes on Table 4, run here first.' },
  ] });

for (const d of PURCHASES) await pick(page, d);
await sleep(800);
await cap({ part: 'B', title: 'ITC Position: decide each purchase', scrollTo: text('Invoices', true), top: 130,
  from: 'Same page, scrolled down to Invoices.',
  marks: [
    { at: row('CR/881'), also: row('ISD/14'), text: 'Five purchases: two invoices, the unregistered freight bill under reverse charge, the bill of entry and the ISD credit. Tick each.' },
    { at: page.getByRole('button', { name: 'Claim', exact: true }), also: page.getByRole('button', { name: 'Never available', exact: true }), text: 'The decision for every ticked purchase. Click Claim here.' },
    { at: page.getByRole('button', { name: 'Import of services', exact: true }), text: 'Import of services: marks a ticked purchase as an import of services, so its credit goes to 4(A)(2).' },
    { at: row('CR/881').locator('td').nth(4), also: row('ISD/14').locator('td').nth(4), text: 'Our suggestion on each, until a decision is made: Claim on all five.' },
  ] });
await page.getByRole('button', { name: 'Claim', exact: true }).first().click(); await text(/5 of 5 decided/).waitFor({ timeout: 30_000 }); await sleep(1500);
await cap({ part: 'B', title: 'ITC Position: decided',
  from: 'Same page, after Claim.',
  marks: [
    { at: text(/5 of 5 decided/), text: 'Every purchase decided.' },
    { at: text(/^Open actions$/i), closest: CARD, text: 'No open actions.' },
    { at: page.getByRole('link', { name: 'Back to GSTR-3B' }), text: 'Click Back to GSTR-3B.' },
  ] });

await page.getByRole('link', { name: 'Back to GSTR-3B' }).click(); await btn(/Start filing/).waitFor({ timeout: 90_000 }); await sleep(1500);
await btn('No IMS changes').click(); await sleep(2500);
await lineButton('Reverse-charge purchases', 'Confirm').click(); await text('Confirm reverse-charge purchases', true).waitFor(); await sleep(1200);
const dialog = page.getByRole('dialog');
await cap({ part: 'B', title: 'Confirm reverse-charge purchases',
  from: 'Click Back to GSTR-3B on ITC Position, click No IMS changes, then click Confirm on the "Reverse-charge purchases" line. This window opens.',
  marks: [
    { at: dialog.getByText(/From your books/), text: 'The figures come from the purchase register: one purchase, the freight bill.' },
    { at: dialog.getByText('Taxable value', { exact: true }), also: dialog.getByText(/^Total tax/), text: 'Taxable ₹20,000, IGST ₹1,000. Used in 3.1(d) and 4(A)(3). Change them if the register is wrong or incomplete.' },
    { at: dialog.getByRole('button', { name: 'Confirm' }), text: 'Click Confirm.' },
  ] });
await dialog.getByRole('button', { name: 'Confirm' }).click(); await sleep(2500);
await cap({ part: 'B', title: 'Every line settled',
  from: 'Back on the GSTR-3B screen after Confirm in the window.',
  marks: [
    { at: lineName('Reverse-charge purchases'), wide: 760, text: 'Reverse charge confirmed: ₹20,000 taxable, ₹1,000 tax.' },
    { at: text('Estimated this month', true), closest: CARD, text: 'Reverse charge ₹1,000 is now counted: payable in cash ₹53,400, all of it already in the cash ledger.' },
    { at: btn(/Start filing/), text: 'Click Start filing.' },
  ] });

// ── Part C, with Part G's "not ready" on the way ─────────────────────────────────────────────────────────
await btn(/Start filing/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1500);
const strip = btn(/Outward/);
await cap({ part: 'C', title: 'Outward supplies',
  from: 'Click Start filing on the GSTR-3B screen (previous page). Step 1 opens.',
  marks: [
    { at: strip, wide: 900, text: 'The five steps. A step is ticked once it is finished; click any step to open it.' },
    { at: row('(a) Outward taxable'), text: '3.1(a): ₹3,80,000 taxable, IGST ₹36,000, CGST and SGST ₹16,200 each, after the credit note.' },
    { at: row('(b) Zero rated'), text: '3.1(b): the export, ₹1,00,000 with IGST ₹18,000.' },
    { at: row('(d) Inward supplies liable to reverse charge'), text: '3.1(d): the freight bill as confirmed, ₹20,000 with IGST ₹1,000. It comes from the books.' },
    { at: text('What 3.1(a) is made of', true), closest: CARD, text: '3.1(a) by GSTR-1 section: B2B ₹4,00,000 less the credit note ₹20,000. Difference 0.' },
    { at: text(/5 · Exempt, nil-rated/), closest: CARD, text: 'Table 5: type exempt, nil-rated and non-GST purchases, then click Confirm, zeros included.' },
  ] });
await cap({ part: 'C', title: 'Notes against exports', scrollTo: text('Notes against exports or SEZ supplies', true), top: 160,
  from: 'Same page, scrolled down the right-hand side.',
  marks: [
    { at: text('Notes against exports or SEZ supplies', true), closest: CARD, text: 'The month has a credit note and an export. Type the part of the credit note against exports or SEZ supplies; it moves from 3.1(a) to 3.1(b).' },
    { at: btn(/Enter, zeros included/), text: 'None of it is against the export here: click Enter, zeros included.' },
  ] });

await btn(/5 File/).click(); await text(/Not ready to file/).waitFor({ timeout: 90_000 }); await sleep(1200);
await cap({ part: 'G', title: 'If File is opened too early',
  from: 'Click 5 File on the step strip before the earlier steps are finished.',
  marks: [
    { at: text(/Not ready to file/), closest: BANNER, text: 'What is not finished, line by line: here Table 5, the notes against exports and the review.' },
    { at: btn(/Go to Outward/), text: 'Click the button on a line to go to the step that clears it.' },
    { at: text('Four steps on the portal', true), closest: CARD, text: 'The portal steps stay closed until the list is clear.' },
  ] });

await btn(/Go to Outward/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1000);
await btn(/Enter, zeros included/).click(); await sleep(2000);
await btn(/Confirm, zeros included/).click(); await sleep(2500);
await cap({ part: 'C', title: 'Notes and Table 5 confirmed',
  from: 'Click Go to Outward on the File step, then Enter, zeros included on the notes and Confirm, zeros included on Table 5.',
  marks: [
    { at: text(/5 · Exempt, nil-rated/), closest: CARD, text: 'Table 5 confirmed, with the time.' },
    { at: strip, wide: 900, text: 'Outward is ticked. Next · ITC is at the foot of the page.' },
  ] });

// ── Part D ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'D', title: 'Eligible ITC',
  from: 'Click Next · ITC on Outward (previous page).',
  marks: [
    { at: text('ITC as per 2B', true), closest: CARD, text: 'The 2B: ₹33,000 in all, ordinary ₹18,000, imports ₹12,000, ISD ₹3,000.' },
    { at: row('A(1) Import of goods'), text: '4(A)(1): the bill of entry, ₹12,000, from the 2B.' },
    { at: row('A(3) Inward supplies liable to reverse charge'), text: '4(A)(3): reverse charge ₹1,000, from the books, equal to 3.1(d).' },
    { at: row('A(4) Inward supplies from ISD'), text: '4(A)(4): the ISD credit, ₹3,000, from the 2B.' },
    { at: row('A(5) All other ITC'), text: '4(A)(5): the two invoices, ₹18,000.' },
    { at: row('C · Net ITC available'), text: '4(C): ₹34,000 net, IGST ₹25,000, CGST and SGST ₹4,500 each.' },
    { at: text('Portal will check', true), closest: CARD, text: 'The portal\'s checks on Table 4.' },
  ] });
await cap({ part: 'D', title: '2B against credit claimed', scrollTo: text('2B vs ITC claimed', true), top: 140,
  from: 'Same page, scrolled down.',
  marks: [
    { at: text('2B vs ITC claimed', true), closest: CARD, text: '₹33,000 in the 2B against ₹33,000 claimed: within 2B. Reverse charge is claimed from the books, so it is not compared with the 2B.' },
    { at: text('Change a decision?', true), closest: CARD, text: 'To change a decision, click ITC Position or Purchase vs 2B. Table 4 re-sums when you come back.' },
    { at: btn(/Next · Review/), text: 'Click Next · Review.' },
  ] });

// ── Part E ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'E', title: 'Review',
  from: 'Click Next · Review on ITC (previous page).',
  marks: [
    { at: text(/Differences from portal draft/i), closest: CARD, text: 'Lines that differ from the portal\'s auto-draft.' },
    { at: page.getByText('Notice risk', { exact: true }).nth(1), closest: CARD, text: 'The cross-checks the department runs: GSTR-1 against 3B, credit against 2B, reverse charge paid against reverse charge claimed.' },
    { at: text('Upload summary', true), closest: CARD, text: 'The portal\'s auto-draft against what will be saved. "We changed" marks a line we fill differently.' },
    { at: btn('Mark reviewed'), text: 'Click Mark reviewed. A figure changed afterwards means reviewing again.' },
    { at: btn('WhatsApp'), also: btn('In person'), text: 'When the client approves, click how they approved: WhatsApp, Email, Phone or In person.' },
  ] });
await btn('Mark reviewed').click(); await sleep(2500);
await cap({ part: 'E', title: 'Reviewed',
  from: 'Same page, after Mark reviewed.',
  marks: [
    { at: page.getByText(/^Sign-off$/i).nth(1), closest: CARD, text: 'The review, recorded with the time.' },
    { at: strip, wide: 900, text: 'Review is ticked.' },
    { at: btn(/Next · Offset/), text: 'Click Next · Offset & pay.' },
  ] });

// ── Part F ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · Offset/).click(); await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(2000);
await cap({ part: 'F', title: 'Offset and pay',
  from: 'Click Next · Offset & pay on Review (previous page).',
  marks: [
    { at: text(/Cash shortfall is 0/), closest: BANNER, text: 'Cash shortfall is 0: the cash ledger covers what is left after credit.' },
    { at: headRow('IGST'), text: 'IGST ₹54,000 payable: ₹25,000 through IGST credit, ₹29,000 to cash.' },
    { at: headRow('CGST'), also: headRow('SGST'), text: 'CGST and SGST ₹16,200 each: ₹4,500 through credit, ₹11,700 to cash.' },
    { at: text(/Challan · PMT-06/), closest: CARD, text: 'Nothing to pay on a challan.' },
    { at: text(/^Ledgers$/), closest: CARD, text: 'Ledger balances as last read, with the time.' },
  ] });
await cap({ part: 'F', title: 'Paid in cash', scrollTo: text('6.2 · Paid in cash', true), top: 110,
  from: 'Same page, scrolled down to 6.2.',
  marks: [
    { at: row('RCM and s.9(5)'), text: 'Reverse charge, ₹1,000 IGST: paid in cash only, never from credit.' },
    { at: row('Other than RCM, from the grid'), text: 'Cash for the rest of the tax: IGST ₹29,000, CGST and SGST ₹11,700 each.' },
    { at: row('Cash ledger balance, tax'), text: 'In the cash ledger: IGST ₹30,000, CGST and SGST ₹12,000 each.' },
    { at: row('Shortfall, all heads'), text: 'Shortfall 0 in every head.' },
  ] });
await cap({ part: 'F', title: 'Ready for File', scrollTo: text(/Cash shortfall is 0/), top: 110,
  from: 'Same page, back at the top.',
  marks: [
    { at: strip, wide: 900, text: 'Offset and pay is ticked.' },
    { at: btn(/Next · File/), text: 'Click Next · File.' },
  ] });

// ── Part G ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · File/).click(); await btn(/Save on the portal|File through AuditGlide/).waitFor({ timeout: 90_000 }); await sleep(1200);
await btn(/^File through AuditGlide/).click(); await sleep(2500);
await cap({ part: 'G', title: 'Ready to file',
  from: 'Click Next · File on Offset and pay (previous page).',
  marks: [
    { at: text('Upload preference', true), closest: CARD, text: 'Click File through AuditGlide: we save, pay and file on the portal, with a code the authorised signatory receives. Or click Download the JSON and file on the portal yourself.' },
    { at: text('You are filing', true), closest: CARD, text: 'Liability ₹87,400, of which ₹1,000 reverse charge in cash. ₹34,000 from credit, ₹53,400 from the cash ledger.' },
    { at: text('Tax liability breakup', true), closest: CARD, text: 'The tax by the period it relates to. All of it is this period here.' },
    { at: text('Four steps on the portal', true), closest: CARD, text: 'The four portal steps, done in order, one button each.' },
    { at: btn('Save on the portal'), text: 'Click Save on the portal: step 1.' },
  ] });
await btn(/Save on the portal/).click(); await text(/Pay and settle/).first().waitFor(); await sleep(6000);
await btn(/Pay and settle/).click(); await sleep(6000);
await btn(/Confirm the breakup/).click(); await btn(/Send the code/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'G', title: 'Saved, paid and the breakup confirmed',
  from: 'Same page. Click Save on the portal, then Pay and settle, then Confirm the breakup; the button changes after each.',
  marks: [
    { at: text('Save GSTR-3B', true), also: text('Confirm the liability breakup', true), wide: 780, text: 'Each step is ticked with its time once the portal confirms it. Pay and settle sets off the credit and the cash, reverse charge included.' },
    { at: btn(/Send the code/), text: 'Click Send the code: it goes to the authorised signatory\'s registered mobile and email.' },
    { at: text(/Ready to file\. Send the code/), closest: BANNER, text: 'Ready to file.' },
  ] });
await btn(/Send the code/).click(); await page.getByLabel('Filing code').waitFor({ timeout: 60_000 }); await sleep(1200);
await page.getByLabel('Filing code').fill('123456'); await sleep(600);
await cap({ part: 'G', title: 'File with the code',
  from: 'Same page, after Send the code.',
  marks: [
    { at: page.getByLabel('Filing code'), text: 'Type the 6-digit code the signatory received.' },
    { at: btn(/^File$/), text: 'Click File.' },
    { at: btn('Send the code again'), text: 'Click Send the code again if the first code expired.' },
  ] });

// ── Part H ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/^File$/).click(); await text(/GSTR-3B filed/).waitFor({ timeout: 120_000 }); await sleep(2500);
await cap({ part: 'H', title: 'Filed',
  from: 'Click File with the code typed (previous page). This replaces the steps once the portal returns the ARN.',
  marks: [
    { at: text(/GSTR-3B filed for/), closest: CARD, text: 'Filed, with the date and the ARN.' },
    { at: text(/Liability discharged/i), also: text(/Negative liability used/i), closest: CARD, text: '₹87,400 discharged: ₹34,000 from credit, ₹53,400 from cash.' },
    { at: btn(/Acknowledgement and computation/), text: 'Click to download one PDF for the client: the ARN, how the liability was paid, Table 3.1 and Table 4.' },
    { at: text('Carried forward', true), closest: CARD, text: 'What carries into the next return. The two buttons open ITC Position for this month or the next.' },
    { at: text(/Completed - Pending Verification/), text: 'The case moves to Completed - Pending Verification.' },
  ] });

await finish();
console.log('done');
