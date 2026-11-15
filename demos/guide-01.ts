/**
 * CA screen guide 1 · GSTR-3B, a monthly regular return with a cash deposit before filing.
 * Sample: Ambar Foods Pvt Ltd, October 2026. IGST ₹50,000 on outward supplies; ₹30,000 of credit in the 2B and
 * ₹10,000 in the credit ledger; ₹5,000 in the cash ledger, so ₹5,000 is deposited by challan before filing.
 * Every page says how it was reached, and every action says what to click (the user's standing rule, 2026-11-15).
 * Usage: DEMO_SCRATCH=... GUIDE_OUT=... tsx demos/guide-01.ts   (scenario 1 freshly seeded)
 */
import { creds, login, openCase, portal, demoData, sleep, BASE } from './lib.js';
import { pick, settle } from './flow.js';
import { openGuide, btnOf, CARD, BANNER, type GuideMeta } from './guide-lib.js';

const c = creds()['1']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000001X' });

export const meta: GuideMeta = {
  file: 'GSTR-3B_Monthly_regular_return_with_cash_deposit',
  title: 'GSTR-3B: monthly regular return with a cash deposit',
  subtitle: 'Screen guide for CA firms · AuditGlide · 15 November 2026',
  sample: 'Shown for a sample client, Ambar Foods Pvt Ltd, October 2026: IGST ₹50,000 on outward supplies, ₹40,000 paid from the credit ledger and ₹10,000 in cash, of which ₹5,000 is deposited by challan before filing.',
  footer: 'GSTR-3B monthly return with a cash deposit · screen guide',
  parts: [
    { id: 'A', title: 'Open the client\'s GSTR-3B', lead: 'From My To-Do to the month\'s GSTR-3B screen.' },
    { id: 'B', title: 'Clear the checks before filing', lead: 'Every line under Upstream work is settled first: the credit decision on each purchase in ITC Position, IMS, and reverse charge.' },
    { id: 'C', title: 'Step 1 · Outward supplies', lead: 'Table 3.1 from the filed GSTR-1 and 1A, and Table 5.' },
    { id: 'D', title: 'Step 2 · Eligible ITC', lead: 'Table 4, summed from the credit decision on each purchase.' },
    { id: 'E', title: 'Step 3 · Review and sign-off', lead: 'What will be saved against the portal\'s auto-draft, and the sign-off.' },
    { id: 'F', title: 'Step 4 · Offset and pay', lead: 'Credit is set off first. A cash shortfall is paid by challan on the GST portal, then the ledgers are read again.' },
    { id: 'G', title: 'Step 5 · File on the portal', lead: 'Save, pay and settle, confirm the breakup, and file with the code the authorised signatory receives.' },
    { id: 'H', title: 'The filed return', lead: 'The ARN, how the liability was paid, and the PDF for the client.' },
  ],
};

const { page, cap, finish } = await openGuide(process.env.GUIDE_OUT!, meta);
const btn = (n: RegExp | string) => btnOf(page, n);
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const fail = async (e: unknown) => { console.error(e); await page.screenshot({ path: `${process.env.GUIDE_OUT}/FAILED.png` }).catch(() => undefined); await finish(); process.exit(1); };
process.on('unhandledRejection', fail);
/** A line of the Upstream work card, by its name: the whole row. */
const upstream = () => page.locator(CARD.split(',')[0]!, { hasText: 'Upstream work' }).last();
const lineName = (t: string) => upstream().getByText(t, { exact: true }).first();
const lineButton = (t: string, b: string) => lineName(t).locator(`xpath=ancestor::*[.//button[normalize-space()="${b}"]][1]`).getByRole('button', { name: b }).first();

// ── Part A ───────────────────────────────────────────────────────────────────────────────────────────────
await login(page, c);
await page.goto(`${BASE}/todo`); await text('Ambar Foods Pvt Ltd').waitFor({ timeout: 60_000 }); await sleep(1500);
const todoRow = page.locator('tr', { hasText: 'Ambar Foods Pvt Ltd' }).first();
await cap({ part: 'A', title: 'Find the case in My To-Do', full: true,
  from: 'Sign in to AuditGlide, then click My To-Do in the left menu, under Filing.',
  marks: [
    { at: page.getByTestId('nav-my-to-do'), text: 'My To-Do: the cases assigned to you.', pad: 4 },
    { at: btnOf(page, 'Current Month'), also: btnOf(page, 'Custom Range'), text: 'The month the cases fall in. Current Month shows cases created or due this month.' },
    { at: page.getByPlaceholder(/Client name, compliance type/), also: text(/^Select clients/), text: 'Search by client, compliance type or period.' },
    { at: todoRow, text: 'Click the case to open it. Here: Ambar Foods Pvt Ltd, GSTR-3B for Oct 2026.' },
  ] });

await todoRow.click();
await page.waitForURL(/\/cases\/[0-9a-f-]+$/, { timeout: 30_000 }).catch(async () => { await page.goto(`${BASE}/cases/${c.caseId}`); });
await text('Ready to prepare').waitFor({ timeout: 60_000 }); await sleep(1500);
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
    { at: btn('Change'), also: text(/Files monthly/), text: 'How the client files. Click Change if the client moved between monthly and quarterly.' },
    { at: text('Upstream work', true), closest: CARD, text: 'What the return is built from, one line each. A green tick is settled; an amber mark needs action.' },
    { at: upstream().getByText(/^Used in /).first(), text: '"Used in" names the table of this return the line\'s figures go into. Nothing is sent to the portal from here.' },
    { at: text('Estimated this month', true), closest: CARD, text: 'The month from what has been read: payable in cash, less the cash ledger, is the deposit still needed. ₹5,000 here.' },
  ] });

await cap({ part: 'B', title: 'Settle each open line', scrollTo: text('Upstream work', true), top: 100,
  from: 'Same screen, scrolled to the Upstream work card.',
  marks: [
    { at: lineName('GSTR-1'), wide: 760, text: 'GSTR-1: filed, as shown on the portal. AuditGlide reads the filing status and the filed GSTR-1 from the portal the first time this screen opens, then uses that copy; the time it was read is on the line.' },
    { at: btn('No IMS changes'), also: btn('Done on the portal'), text: 'IMS: click one of the two buttons. No IMS changes if nothing was accepted, rejected or kept pending this month. Done on the portal if it was; the line then waits for the regenerated 2B.' },
    { at: lineName('GSTR-2B'), wide: 760, text: 'GSTR-2B: read, with ₹30,000 of credit.' },
    { at: lineButton('Credit decision on each purchase', 'View'), text: 'One purchase has no credit decision. Click View to decide it in ITC Position.' },
    { at: lineButton('Reverse-charge purchases', 'Confirm'), text: 'Reverse-charge purchases: click Confirm. If the zeros from the books are wrong, type the real figures in the window that opens.' },
    { at: lineName('Credit and cash ledgers'), wide: 760, text: 'The credit and cash ledgers, read from the portal. The offset and the challan use them.' },
  ] });

await lineButton('Credit decision on each purchase', 'View').click();
await text(/Table 4 as it will go into GSTR-3B/).waitFor({ timeout: 120_000 }); await sleep(2000);
await cap({ part: 'B', title: 'ITC Position: the month\'s credit',
  from: 'Click View on the "Credit decision on each purchase" line of the GSTR-3B screen (previous page). ITC Position is also in the left menu, under Reconciliation.',
  marks: [
    { at: page.getByRole('link', { name: 'Back to GSTR-3B' }), text: 'Back to GSTR-3B returns to the GSTR-3B screen.' },
    { at: text(/^Ambar Foods Pvt Ltd ·/), also: page.getByRole('combobox').first(), text: 'The client and the month, already chosen.' },
    { at: text(/^ITC as per 2B$/i), closest: CARD, text: 'The month\'s 2B: ordinary credit, imports and ISD.' },
    { at: text(/^Open actions$/i), closest: CARD, text: 'Purchases with no decision yet: 1 here.' },
    { at: text('Table 4 as it will go into GSTR-3B', true), closest: CARD, text: 'Table 4, summed from the decision on each purchase. Nothing here is typed.' },
    { at: text('Checks the portal will make', true), closest: CARD, text: 'The checks the portal makes on Table 4, run here first.' },
  ] });

await pick(page, 'HP/1042'); await sleep(800);
await cap({ part: 'B', title: 'ITC Position: decide each purchase', scrollTo: text('Invoices', true), top: 130,
  from: 'Same page, scrolled down to Invoices.',
  marks: [
    { at: page.locator('tr', { hasText: 'HP/1042' }), text: 'Tick the purchase. Here: Hari Packaging, HP/1042, ₹30,000.' },
    { at: page.getByRole('button', { name: 'Claim', exact: true }), also: page.getByRole('button', { name: 'Never available', exact: true }), text: 'The decision for every ticked purchase. Click Claim here.' },
    { at: text('suggested', true), closest: 'td', text: 'Our suggestion, until a decision is made.' },
    { at: page.getByLabel('Reason'), text: 'The reason, for a credit given back for now or for good.' },
    { at: text('Only those needing a look', true), pad: 4, text: 'Tick to show only the purchases that need a look.' },
  ] });
await page.getByRole('button', { name: 'Claim', exact: true }).first().click(); await settle(page, 2500);
await cap({ part: 'B', title: 'ITC Position: decided',
  from: 'Same page, after Claim.',
  marks: [
    { at: text(/1 of 1 decided/), text: 'Every purchase decided.' },
    { at: text(/^Open actions$/i), closest: CARD, text: 'No open actions.' },
    { at: page.getByRole('link', { name: 'Back to GSTR-3B' }), text: 'Click Back to GSTR-3B.' },
  ] });

await page.getByRole('link', { name: 'Back to GSTR-3B' }).click(); await btn(/Start filing/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'B', title: 'Back on the GSTR-3B screen',
  from: 'Click Back to GSTR-3B on ITC Position (previous page).',
  marks: [
    { at: lineName('Credit decision on each purchase'), wide: 760, text: 'The credit decision line is ticked.' },
    { at: btn('No IMS changes'), also: btn('Done on the portal'), text: 'Click No IMS changes: no IMS action was taken this month.' },
    { at: lineButton('Reverse-charge purchases', 'Confirm'), text: 'Then click Confirm on the reverse-charge line.' },
  ] });

await btn('No IMS changes').click(); await sleep(2500);
await lineButton('Reverse-charge purchases', 'Confirm').click(); await text('Confirm reverse-charge purchases', true).waitFor(); await sleep(1200);
const dialog = page.getByRole('dialog');
await cap({ part: 'B', title: 'Confirm reverse-charge purchases',
  from: 'After No IMS changes, click Confirm on the "Reverse-charge purchases" line of the GSTR-3B screen. This window opens.',
  marks: [
    { at: dialog.getByText('Confirm reverse-charge purchases', { exact: true }), also: dialog.getByText(/Your books show/), text: 'Used in 3.1(d) and 4(A)(3). The books show none this month.' },
    { at: dialog.getByText('Taxable value', { exact: true }), also: dialog.getByText(/^Total tax/), text: 'Taxable value and tax by head. Leave the zeros, or type the real figures if the books missed a purchase.' },
    { at: dialog.getByRole('button', { name: 'Confirm' }), text: 'Click Confirm.' },
  ] });
await dialog.getByRole('button', { name: 'Confirm' }).click(); await sleep(2500);
await cap({ part: 'B', title: 'Every line settled',
  from: 'Back on the GSTR-3B screen after Confirm in the window.',
  marks: [
    { at: text('Upstream work', true), closest: CARD, text: 'Every line is ticked: IMS shows No IMS changes, reverse charge shows Confirmed as nil.' },
    { at: btn(/Start filing/), text: 'Click Start filing.' },
  ] });

// ── Part C, with Part G's "not ready" on the way ─────────────────────────────────────────────────────────
await btn(/Start filing/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1500);
const strip = btn(/Outward/);
await cap({ part: 'C', title: 'Outward supplies',
  from: 'Click Start filing on the GSTR-3B screen (previous page). Step 1 opens.',
  marks: [
    { at: strip, wide: 900, text: 'The five steps. A step is ticked once it is finished; click any step to open it.' },
    { at: text(/Liability agrees with GSTR-1/), closest: BANNER, text: 'Our 3.1 against the filed GSTR-1 and 1A.' },
    { at: text(/3\.1 · Outward and reverse-charge/), closest: CARD, text: 'Table 3.1. Lines from GSTR-1 and 1A are locked; 3.1(d) comes from the books.' },
    { at: text('What 3.1(a) is made of', true), closest: CARD, text: '3.1(a) by GSTR-1 section. The total matches 3.1(a): difference 0.' },
    { at: text(/5 · Exempt, nil-rated/), closest: CARD, text: 'Table 5: type exempt, nil-rated and non-GST purchases, then click Confirm, zeros included.' },
    { at: text('Need to change an outward figure?', true), closest: CARD, text: 'A wrong outward figure is corrected in GSTR-1A, not here.' },
    { at: btn(/Next · ITC/), text: 'Next · ITC opens step 2.' },
  ] });

await btn(/5 File/).click(); await text(/Not ready to file/).waitFor({ timeout: 90_000 }); await sleep(1200);
await cap({ part: 'G', title: 'If File is opened too early',
  from: 'Click 5 File on the step strip before the earlier steps are finished.',
  marks: [
    { at: text(/Not ready to file/), closest: BANNER, text: 'What is not finished, line by line.' },
    { at: btn(/Go to Outward/), also: btn(/Go to Offset/), text: 'Click the button on a line to go to the step that clears it.' },
    { at: text('Four steps on the portal', true), closest: CARD, text: 'The portal steps stay closed until the list is clear.' },
  ] });

await btn(/Go to Outward/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1000);
await btn(/Confirm, zeros included/).click(); await sleep(2500);
await cap({ part: 'C', title: 'Table 5 confirmed',
  from: 'Click Go to Outward on the File step, then Confirm, zeros included on Table 5.',
  marks: [
    { at: text(/5 · Exempt, nil-rated/), closest: CARD, text: 'Table 5 confirmed, with the time.' },
    { at: strip, wide: 900, text: 'Outward is ticked.' },
    { at: btn(/Next · ITC/), text: 'Click Next · ITC.' },
  ] });

// ── Part D ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'D', title: 'Eligible ITC',
  from: 'Click Next · ITC on Outward (previous page).',
  marks: [
    { at: text('ITC as per 2B', true), closest: CARD, text: 'The month\'s 2B: ordinary credit, imports and ISD.' },
    { at: text(/RCM ITC · 4A\(3\)/), closest: CARD, text: '4(A)(3): reverse-charge credit, paid in cash through 3.1(d).' },
    { at: text(/Reversed · 4B/), closest: CARD, text: '4(B): credit given back this month.' },
    { at: text(/Net ITC · 4C/), closest: CARD, text: '4(C): the net credit that goes to the offset.' },
    { at: text('FY short claim', true), closest: CARD, text: 'Credit in the 2B not claimed so far this financial year.' },
    { at: text('4 · Eligible ITC', true), closest: CARD, text: 'Table 4 from the decision on each purchase. To change a figure, change the decision in ITC Position.' },
    { at: text('Portal will check', true), closest: CARD, text: 'The portal\'s checks on Table 4: 6 of 6 pass.' },
  ] });
await cap({ part: 'D', title: '2B against credit claimed', scrollTo: text('2B vs ITC claimed', true), top: 140,
  from: 'Same page, scrolled down.',
  marks: [
    { at: text('2B vs ITC claimed', true), closest: CARD, text: '2B against credit claimed, month by month and for the year so far.' },
    { at: text('Change a decision?', true), closest: CARD, text: 'To change a decision, click ITC Position or Purchase vs 2B. Table 4 re-sums when you come back.' },
    { at: btn(/Next · Review/), text: 'Click Next · Review.' },
  ] });

// ── Part E ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'E', title: 'Review',
  from: 'Click Next · Review on ITC (previous page).',
  marks: [
    { at: text(/Differences from portal draft/i), closest: CARD, text: 'Lines that differ from the portal\'s auto-draft.' },
    { at: text(/Lines over threshold/i), closest: CARD, text: 'Lines that moved more than 25% from last month.' },
    { at: page.getByText('Notice risk', { exact: true }).nth(1), closest: CARD, text: 'The cross-checks the department runs: GSTR-1 against 3B, credit against 2B.' },
    { at: text('Upload summary', true), closest: CARD, text: 'The portal\'s auto-draft against what will be saved. "We changed" marks a line we fill differently.' },
    { at: page.getByPlaceholder(/Anything to record/), text: 'Type a note for the record, if any.' },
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
    { at: text(/Cash shortfall ₹5,000/), closest: BANNER, text: 'Cash still to find: ₹5,000. Filing opens when it is 0.' },
    { at: text('6.1 · ITC utilisation', true), closest: CARD, text: '6.1: tax paid through credit, head by head. The boxes can be changed by hand.' },
    { at: btn('Optimise offsets'), also: btn('Reset'), text: 'Optimise offsets fills the grid to use credit before cash. Reset puts it back after a hand change.' },
    { at: text(/^Rule 86B$/), closest: CARD, text: 'Rule 86B: click Applies or Exempt, for a month above ₹50 lakh taxable value.' },
    { at: text(/Challan · PMT-06/), closest: CARD, text: 'Challan PMT-06: the deposit still needed, by head. ₹5,000 IGST here.' },
    { at: btn('Pay on the GST portal'), text: 'Click Pay on the GST portal: the portal\'s payment page opens in a new tab. Create and pay the challan there.' },
    { at: btn('Refresh ledgers'), text: 'Back here, click Refresh ledgers to read the cash ledger again.' },
    { at: text(/^Ledgers$/), closest: CARD, text: 'Ledger balances as last read, with the time.' },
  ] });
const row = (t: string) => page.locator('tr', { hasText: t }).first();
await cap({ part: 'F', title: 'Paid in cash', scrollTo: text('6.2 · Paid in cash', true), top: 110,
  from: 'Same page, scrolled down to 6.2.',
  marks: [
    { at: text('6.2 · Paid in cash', true), wide: 700, text: '6.2: what is paid in cash.' },
    { at: row('Other than RCM, from the grid'), text: 'Cash needed for tax: ₹10,000.' },
    { at: row('Cash ledger balance, tax'), text: 'Already in the cash ledger: ₹5,000.' },
    { at: row('Short on tax'), text: 'To deposit: ₹5,000.' },
    { at: row('Interest, additional (self-assessed)'), text: 'Interest the firm adds over the portal\'s own 5.1 figure: type it by head, then click Save.' },
    { at: row('Shortfall, all heads'), text: 'Total still to deposit, all heads.' },
  ] });

demoData('deposit 1 5000');
await btn('Refresh ledgers').click();
await text(/Nothing to pay/).waitFor({ timeout: 60_000 }); await sleep(1500);
await cap({ part: 'F', title: 'After the deposit',
  from: 'Pay the ₹5,000 challan on the GST portal in the tab Pay on the GST portal opened, come back to this tab and click Refresh ledgers.',
  marks: [
    { at: text(/Cash shortfall is 0/), closest: BANNER, text: 'Cash shortfall is 0.' },
    { at: text(/Challan · PMT-06/), closest: CARD, text: 'Nothing to pay: the cash ledger covers the liability.' },
    { at: text(/^Ledgers$/), closest: CARD, text: 'The cash ledger now holds ₹10,000.' },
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
    { at: text('You are filing', true), closest: CARD, text: 'The liability and how it is paid: ₹40,000 from credit, ₹10,000 from cash.' },
    { at: text('Tax liability breakup', true), closest: CARD, text: 'The tax by the period it relates to. All of it is this period here; to add an earlier period, type the month and the heads, then click Add an earlier period.' },
    { at: text('Authorised signatory', true), closest: CARD, text: 'The authorised signatory on record.' },
    { at: text('Four steps on the portal', true), closest: CARD, text: 'The four portal steps, done in order, one button each.' },
    { at: btn('Save on the portal'), text: 'Click Save on the portal: step 1.' },
    { at: text('Nothing sent yet.', true), closest: BANNER, text: 'Where the filing stands.' },
  ] });
await btn(/Save on the portal/).click(); await text(/Pay and settle/).first().waitFor(); await sleep(6000);
await btn(/Pay and settle/).click(); await sleep(6000);
await btn(/Confirm the breakup/).click(); await btn(/Send the code/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'G', title: 'Saved, paid and the breakup confirmed',
  from: 'Same page. Click Save on the portal, then Pay and settle, then Confirm the breakup; the button changes after each.',
  marks: [
    { at: text('Save GSTR-3B', true), also: text('Confirm the liability breakup', true), wide: 780, text: 'Each step is ticked with its time once the portal confirms it. Pay and settle sets off the credit and the cash.' },
    { at: text('On the portal', true), also: text('Add an earlier period', true), text: 'The breakup as the portal shows it after payment.' },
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
    { at: text(/Waiting for the code/), closest: BANNER, text: 'Waiting for the code.' },
  ] });

// ── Part H ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/^File$/).click(); await text(/GSTR-3B filed/).waitFor({ timeout: 120_000 }); await sleep(2500);
await cap({ part: 'H', title: 'Filed',
  from: 'Click File with the code typed (previous page). This replaces the steps once the portal returns the ARN.',
  marks: [
    { at: text(/GSTR-3B filed for/), closest: CARD, text: 'Filed, with the date and the ARN.' },
    { at: text(/Liability discharged/i), also: text(/Negative liability used/i), closest: CARD, text: 'The liability and how it was paid.' },
    { at: btn(/Acknowledgement and computation/), text: 'Click to download one PDF for the client: the ARN, how the liability was paid, Table 3.1 and Table 4.' },
    { at: btn('Send on WhatsApp'), also: btn('Email'), text: 'Sending from here is not switched on yet. Download the PDF and send it.' },
    { at: text('What closed with this filing', true), closest: CARD, text: 'What closed with this filing.' },
    { at: text('Carried forward', true), closest: CARD, text: 'What carries into the next return. The two buttons open ITC Position for this month or the next.' },
    { at: text(/Completed - Pending Verification/), text: 'The case moves to Completed - Pending Verification.' },
  ] });

await finish();
console.log('done');
