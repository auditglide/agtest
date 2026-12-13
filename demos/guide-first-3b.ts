/**
 * CA screen guide 3 · GSTR-3B for someone who has never used AuditGlide: one monthly return, from signing in to the
 * filing code. Sample: Ambar Foods Pvt Ltd, November 2026 (seed scenario 6). Built 12 Dec 2026, after the filing gate
 * was split into what blocks filing (only what the portal refuses, or figures we cannot file without) and warnings.
 * Every page says how it was reached, and every action says what to click.
 * Usage: DEMO_SCRATCH=... GUIDE_OUT=... tsx demos/guide-first-3b.ts   (scenario 6 freshly seeded, stub portal on)
 */
import { creds, login, openCase, portal, demoData, sleep, BASE } from './lib.js';
import { pick, settle } from './flow.js';
import { openGuide, btnOf, CARD, BANNER, type GuideMeta } from './guide-lib.js';

const c = creds()['6']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271126000001X' });

export const meta: GuideMeta = {
  file: 'GSTR-3B_First_filing_in_AuditGlide',
  title: 'Filing GSTR-3B in AuditGlide',
  subtitle: 'A first filing, step by step · AuditGlide · 12 December 2026',
  sample: 'Shown for a sample client, Ambar Foods Pvt Ltd, November 2026: IGST ₹50,000 on outward supplies; ₹30,000 of credit in the GSTR-2B and ₹10,000 already in the credit ledger; ₹5,000 in the cash ledger, so ₹5,000 more is deposited by challan before filing. The firm, the client and the figures are made up.',
  footer: 'Filing GSTR-3B in AuditGlide · screen guide',
  parts: [
    { id: 'A', title: 'Sign in and open the case', lead: 'From the sign-in page to the month\'s GSTR-3B screen.' },
    { id: 'B', title: 'Step 1 · Data', lead: 'What the return is built from: the portal and the purchase register. Read the portal brings it up to date in one go.' },
    { id: 'C', title: 'Step 2 · Outward supplies', lead: 'Table 3.1 from the filed GSTR-1 and 1A, and reverse charge from the books.' },
    { id: 'D', title: 'Step 3 · Eligible ITC', lead: 'Table 4, summed from the credit decision on each purchase, and Table 5.' },
    { id: 'E', title: 'Step 4 · Review', lead: 'What will be saved against the portal\'s own draft, and the checks that bring a notice after filing.' },
    { id: 'F', title: 'Step 5 · Offset and pay', lead: 'Credit is set off first. A cash shortfall is paid by challan on the GST portal, then the ledgers are read again.' },
    { id: 'G', title: 'Step 6 · File on the portal', lead: 'Connect the client, save on the portal and check what it holds, then pay and file with the code the authorised signatory receives.' },
    { id: 'H', title: 'The filed return', lead: 'The ARN, how the liability was paid, and the PDF for the client.' },
  ],
  rules: {
    title: 'What stops filing, and what does not',
    lead: 'The File step lists both. A block keeps the portal steps closed. A warning is shown with a Go to button, and filing goes ahead.',
    columns: [
      { heading: 'Blocks filing', tone: 'block', lines: [
        'The return is already filed.',
        'The previous month\'s GSTR-3B is not filed.',
        'More than three years past the due date.',
        'A quarterly filer\'s month that is not a return month.',
        'GSTR-1 or GSTR-2B not read yet.',
        'ITC Position could not be read for the month.',
        'Credit and cash ledgers not read.',
        'A check the portal makes fails: reclaim above the reversal ledger, RCM credit above RCM paid, Table 3.2 above 3.1(a).',
        'The offset has errors.',
        'Cash shortfall: the cash ledger does not cover the liability.',
        'Liability breakup above the liability.',
        'No authorised signatory PAN on the client.',
      ] },
      { heading: 'Warning only', tone: 'warn', lines: [
        'IMS not read, decisions made here not saved on the portal, or records rejected or kept pending in IMS still in the 2B (recompute it).',
        'Table 5 (exempt, nil-rated, non-GST) not confirmed.',
        'Credit or debit notes not split between exports and SEZ.',
        'Table 3.2 cannot be completed from the GSTR-1.',
        'Rule 86B not answered for a month above ₹50 lakh.',
        'No Rule 42/43 working with exempt supplies.',
        'Interest (5.1) not read, or not explained.',
        'Monthly or quarterly on our record differs from the portal.',
        'The previous return\'s status not read.',
        'ITC above the GSTR-2B, and the other credit-decision checks.',
      ] },
      { heading: 'Not asked at all', tone: 'none', lines: [
        'A review sign-off: there is none.',
        'The client\'s approval: agreed with the client outside AuditGlide.',
        'Notice risk (DRC-01B, DRC-01C): shown on Review, never a block.',
      ] },
    ],
  },
};

const { page, cap, narrate, finish } = await openGuide(process.env.GUIDE_OUT!, meta);
const btn = (n: RegExp | string) => btnOf(page, n);
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const fail = async (e: unknown) => { console.error(e); await page.screenshot({ path: `${process.env.GUIDE_OUT}/FAILED.png` }).catch(() => undefined); await finish(); process.exit(1); };
process.on('unhandledRejection', fail);

// ── Part A ───────────────────────────────────────────────────────────────────────────────────────────────
await page.goto(`${BASE}/login`); await page.getByPlaceholder('you@yourfirm.com').waitFor(); await sleep(800);
await narrate('Filing a GSTR-3B in AuditGlide, from the case to the A R N. The sample client is Ambar Foods, November 2026. This runs on a test copy: nothing is sent to the GST portal.');
await page.getByPlaceholder('you@yourfirm.com').fill(c.email); await page.getByPlaceholder('••••••••').fill(c.password);
await cap({ part: 'A', title: 'Sign in', full: true,
  from: 'Open AuditGlide in the browser. The sign-in page opens.',
  marks: [
    { at: page.getByPlaceholder('you@yourfirm.com'), text: 'Type your work email.' },
    { at: page.getByPlaceholder('••••••••'), text: 'Type your password. The first time, AuditGlide asks you to set a new one.' },
    { at: page.getByRole('button', { name: /sign in|log in|login/i }), text: 'Click Sign in.' },
  ] });
await page.getByRole('button', { name: /sign in|log in|login/i }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20_000 });
await page.goto(`${BASE}/todo`); await text('Ambar Foods Pvt Ltd').waitFor({ timeout: 60_000 }); await sleep(1500);
const todoRow = page.locator('tr', { hasText: 'Ambar Foods Pvt Ltd' }).first();
await cap({ part: 'A', title: 'Find the case in My To-Do', full: true,
  from: 'After Sign in (previous page), click My To-Do in the left menu, under Filing.',
  marks: [
    { at: page.getByTestId('nav-my-to-do'), text: 'My To-Do: the cases assigned to you.', pad: 4 },
    { at: btnOf(page, 'Current Month'), also: btnOf(page, 'Custom Range'), text: 'The month the cases fall in. Current Month shows cases created or due this month.' },
    { at: page.getByPlaceholder(/Client name, compliance type/), also: text(/^Select clients/), text: 'Search by client, compliance type or period.' },
    { at: todoRow, text: 'Click the case to open it. Here: Ambar Foods Pvt Ltd, GSTR-3B for Nov 2026.' },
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

// ── Part B · Step 1, Data ────────────────────────────────────────────────────────────────────────────────
await openCase(page, c, /Read the portal|Filed/); await sleep(1500);
const strip = btn(/Outward/);
const dataCard = page.getByTestId('data-step');
const dline = (k: string) => page.getByTestId(`portal-row-${k}`).first();
await cap({ part: 'B', title: 'Step 1 · Data',
  from: 'Click Open on the case\'s GSTR-3B card (previous page). The GSTR-3B screen opens on Data.',
  marks: [
    { at: strip, wide: 900, text: 'Six steps: Data, then the five filing steps. A step is ticked once it is finished; click any step to open it.' },
    { at: dataCard.getByText('Read from the portal', { exact: true }), also: dataCard.getByText(/^As held now/), text: 'What is held from the portal: whatever the nightly read brought in.' },
    { at: dline('gstr1'), text: 'GSTR-1: filed, with its taxable value and tax, and when it was read.' },
    { at: dline('gstr2b'), text: 'GSTR-2B: the records and the ITC it offers.' },
    { at: dline('ims'), text: 'IMS: not read yet here.' },
    { at: dline('ledger_cash'), also: dline('ledger_credit'), text: 'The cash and credit ledgers the offset and the challan use.' },
    { at: btn(/^Read the portal$/), text: 'Click Read the portal to bring everything up to date in one go.' },
    { at: text('Estimated this month', true), closest: CARD, text: 'The month from what is held: ₹5,000 still to deposit.' },
  ] });

await btn(/^Read the portal$/).click();
const dlg = page.getByRole('dialog');
const wline = (t: string) => dlg.locator('li', { hasText: t }).first();
await dlg.getByText(/Not running\./).waitFor({ timeout: 60_000 }); await sleep(900);
await cap({ part: 'B', title: 'Read the portal: if the Portal Connector is off', area: dlg, areaPad: 14,
  from: 'Click Read the portal on the Data step (previous page).',
  marks: [
    { at: wline('Portal Connector'), text: 'Portal Connector: the AuditGlide program on the office computer that reads the GST portal. Not seen for 30 minutes here, so nothing is asked for.' },
    { at: dlg.getByRole('button', { name: 'Try again' }), text: 'Switch on the office computer, then click Try again.' },
  ] });
demoData('connector 6 0');
await dlg.getByRole('button', { name: 'Try again' }).click();
await dlg.locator('li[data-state="waiting"]').first().waitFor({ timeout: 60_000 }).catch(async (e) => { await page.screenshot({ path: `${process.env.GUIDE_OUT}/FAILED.png` }); throw e; }); await sleep(900);
await cap({ part: 'B', title: 'Read the portal: reading', area: dlg, areaPad: 14,
  from: 'With the office computer switched on, click Try again in the same window.',
  marks: [
    { at: wline('Portal Connector'), text: 'Running: the office computer is on.' },
    { at: dlg.locator('li[data-state="waiting"]').first(), text: 'Asked for now, in one go: the filing status, IMS, the ledgers, and the GSTR-1 and 2B if not already read. About a minute.' },
    { at: dlg.locator('li[data-state="ok"]').nth(1), text: 'Already read, with the time: not asked for again.' },
    { at: dlg.getByRole('button', { name: 'Close' }).last(), text: 'Close if you like: the Data step fills in by itself as each line arrives.' },
  ] });
demoData('pc 6');
await dlg.getByRole('button', { name: 'Done', exact: true }).waitFor({ timeout: 60_000 }); await sleep(1200);
await cap({ part: 'B', title: 'Read the portal: done', area: dlg, areaPad: 14,
  from: 'Same window, once the office computer has read the portal.',
  marks: [
    { at: dlg.getByTestId('prepare-lines'), text: 'Every line read, with the time. A line the portal did not have says so.' },
    { at: dlg.getByRole('button', { name: 'Done', exact: true }), text: 'Click Done.' },
  ] });
await dlg.getByRole('button', { name: 'Done', exact: true }).click();
await btn(/Read the portal again/).waitFor({ timeout: 60_000 }); await sleep(1500);
await cap({ part: 'B', title: 'Data, read from the portal',
  from: 'Click Done in the window (previous page).',
  marks: [
    { at: dataCard.getByText(/^Portal read /), text: 'When the portal was read.' },
    { at: dline('ims'), text: 'IMS read: it matches the 2B, so nothing rejected or kept pending is still in it.' },
    { at: btn(/Read the portal again/), text: 'Read the portal again after the client files, or after a challan is paid.' },
    { at: btn(/Next · Outward/), text: 'Next · Outward opens step 2. It waits only for a GSTR-1 and a 2B.' },
  ] });

const files = page.getByTestId('purchase-files');
await cap({ part: 'B', title: 'The month\'s purchases', scrollTo: files, top: 160,
  from: 'Same Data step, scrolled down. Purchase vs 2A/2B shows the same row of tiles.',
  marks: [
    { at: files, text: 'Files: the month\'s purchase register, the file it came from (View opens it), and bills added and to check.' },
    { at: files.getByRole('button', { name: /Add files/ }), text: 'Add files: a purchase register (Excel or CSV) is imported; bills and notes (PDF or photo) are read by AI and listed to check.' },
    { at: files.getByRole('button', { name: /Type one in/ }), text: 'Type one in: a purchase the books missed, by hand.' },
    { at: page.getByTestId('source-open-zoho'), text: 'Zoho Books: pulls the month\'s purchases. Click it, then Connect if the client is not connected.' },
    { at: page.getByTestId('source-open-tally'), text: 'Tally: click it, then Pull Nov 2026 from Tally. The Tally Connector on the office PC sends them.' },
  ] });

await files.getByRole('button', { name: /Type one in/ }).click(); await page.getByRole('dialog').waitFor(); await sleep(900);
const typeIn = page.getByRole('dialog');
await cap({ part: 'B', title: 'Adding a purchase the books missed', area: typeIn, areaPad: 14,
  from: 'Click Type one in on the Files tile (previous page). A bill added through Add files opens the same window, filled in from the bill, with the bill beside it.',
  marks: [
    { at: typeIn.getByRole('radiogroup'), text: 'Invoice, credit note or debit note. A credit note is carried as negative.' },
    { at: typeIn.getByText('Supplier GSTIN', { exact: true }), also: typeIn.getByText('Invoice date', { exact: true }), text: 'Supplier, invoice number and date. No GSTIN is allowed only for reverse charge.' },
    { at: typeIn.getByText('Taxable value', { exact: true }), also: typeIn.getByText('Place of supply', { exact: true }), text: 'Taxable value and tax by head.' },
    { at: typeIn.getByText('Reverse charge', { exact: true }), text: 'Tick for reverse charge: it then counts on the reverse-charge line of Outward.' },
    { at: typeIn.getByRole('button', { name: 'Add to the register' }), text: 'Add to the register. ITC Position, the reverse-charge line and Table 4 pick it up. Nothing is added in this guide.' },
  ] });
await page.keyboard.press('Escape'); await sleep(600);

// ── Part C · Step 2, Outward ─────────────────────────────────────────────────────────────────────────────
await btn(/Next · Outward/).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1500);
const rcmRow = page.getByTestId('row-3-1-d');
await cap({ part: 'C', title: 'Step 2 · Outward',
  from: 'Close the window, then click Next · Outward on Data.',
  marks: [
    { at: text(/3\.1 · Outward and reverse-charge/), closest: CARD, text: 'Table 3.1. Lines from GSTR-1 and 1A are locked.' },
    { at: rcmRow, text: '3.1(d), reverse charge: from the books (purchase register, Tally or Zoho Books) unless a figure is entered. The row says which. Nothing to confirm.' },
    { at: rcmRow.getByRole('button', { name: 'Edit' }), text: 'Edit: enter or correct the figure.' },
    { at: page.getByTestId('correct-in-gstr1a'), text: 'Correct in GSTR-1A: a wrong outward figure is corrected there, while this return is open.' },
    { at: page.getByRole('button', { name: /Show by GSTR-1 section/ }), text: 'The GSTR-1 sections behind 3.1(a). If they do not add up, the difference shows in red above the table.' },
    { at: btn(/Next · ITC/), text: 'Click Next · ITC.' },
  ] });

await rcmRow.getByRole('button', { name: 'Edit' }).click(); await text('Reverse-charge purchases', true).waitFor(); await sleep(1200);
const dialog = page.getByRole('dialog');
await cap({ part: 'C', title: 'Reverse-charge purchases',
  from: 'Click Edit on row 3.1(d) of Outward (previous page). This window opens.',
  marks: [
    { at: dialog.getByText('Reverse-charge purchases', { exact: true }), also: dialog.getByText(/Your books show/), text: 'Used in 3.1(d) and 4(A)(3). Filled in from the books: none this month.' },
    { at: dialog.getByText('Taxable value', { exact: true }), also: dialog.getByText(/^Total tax/), text: 'Type the real figures only if the books missed a purchase.' },
    { at: dialog.getByRole('button', { name: 'Save' }), text: 'Save keeps the typed figure. Nothing to change here: Cancel.' },
  ] });
await dialog.getByRole('button', { name: 'Cancel' }).click(); await sleep(1200);

await btn(/6 File/).click(); await text(/Not ready to file/).waitFor({ timeout: 90_000 }); await sleep(1200);
await cap({ part: 'C', title: 'If File is opened too early',
  from: 'Click 6 File on the step strip before the earlier steps are finished.',
  marks: [
    { at: text(/Not ready to file/), closest: BANNER, text: 'Not ready to file: what blocks filing. Here, the cash shortfall of ₹5,000.' },
    { at: btn(/Go to Offset/), text: 'Click Go to Offset to clear it.' },
    { at: page.getByTestId('filing-card'), text: 'The filing steps stay closed until nothing blocks. Warnings, such as Table 5 not confirmed, show on their own steps and do not stop filing.' },
  ] });

// ── Part D · Step 3, ITC ─────────────────────────────────────────────────────────────────────────────────
await page.getByRole('button', { name: /^\s*3\s*ITC\s*$/ }).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500);
const itcRow = page.getByTestId('line-itc');
await cap({ part: 'D', title: 'Step 3 · ITC',
  from: 'Click 3 ITC on the step strip. Normally reached by Next · ITC on Outward.',
  marks: [
    { at: itcRow, text: 'Credit decision on each purchase: a bill in the 2B and the books is claimed by default. Only the exceptions need a look. Click View to see them in ITC Position.' },
    { at: text('ITC as per 2B', true), closest: CARD, text: 'The month\'s 2B: ordinary credit, imports and ISD.' },
    { at: text(/Net ITC · 4C/), closest: CARD, text: '4(C): the net credit that goes to the offset.' },
    { at: text('4 · Eligible ITC', true), closest: CARD, text: 'Table 4 from the decision on each purchase. To change a figure, change the decision in ITC Position.' },
  ] });

const t5 = page.getByTestId('table-5');
await cap({ part: 'D', title: 'Table 5', scrollTo: t5, top: 140,
  from: 'Same page, scrolled down below Table 4.',
  marks: [
    { at: t5, text: 'Table 5: exempt, nil-rated, composition and non-GST purchases, inter-State and intra-State, as on the portal.' },
    { at: t5.getByRole('button', { name: /Confirm, zeros included/ }), text: 'Click Confirm, zeros included. It then says Confirmed, with the time.' },
    { at: btn(/Next · Review/), text: 'Next · Review comes after a look at ITC Position.' },
  ] });
await t5.getByRole('button', { name: /Confirm, zeros included/ }).click(); await t5.getByText(/^Confirmed /).waitFor({ timeout: 30_000 }); await sleep(1000);
await page.evaluate(() => window.scrollTo(0, 0)); await sleep(600);

await itcRow.getByRole('button', { name: 'View' }).click();
await text(/Table 4 as it will go into GSTR-3B/).waitFor({ timeout: 120_000 }); await sleep(2000);
await cap({ part: 'D', title: 'ITC Position: the month\'s credit',
  from: 'Click View on the credit decision line of the ITC step (previous page). ITC Position is also in the left menu, under Reconciliation.',
  marks: [
    { at: page.getByRole('link', { name: 'Back to GSTR-3B' }), text: 'Back to GSTR-3B returns to the ITC step.' },
    { at: text(/^ITC as per 2B$/i), closest: CARD, text: 'The month\'s 2B: ordinary credit, imports and ISD.' },
    { at: text(/^Open actions$/i), closest: CARD, text: 'Purchases that need a look: none here.' },
    { at: text('Table 4 as it will go into GSTR-3B', true), closest: CARD, text: 'Table 4, summed from the decision on each purchase. Nothing here is typed.' },
  ] });

await pick(page, 'HP/1042'); await sleep(800);
await cap({ part: 'D', title: 'ITC Position: the decisions', scrollTo: text('Invoices', true), top: 130,
  from: 'Same page, scrolled down to Invoices, with the purchase ticked.',
  marks: [
    { at: page.locator('tr', { hasText: 'HP/1042' }), text: 'Tick a purchase to change its decision. Here: Hari Packaging, HP/1042, ₹30,000, claimed as suggested.' },
    { at: page.getByRole('button', { name: 'Claim', exact: true }), also: page.getByRole('button', { name: 'Ineligible', exact: true }), text: 'Claim: 4(A). Pending: not this month. Reverse: 4(B)(2), can be reclaimed. Disallow: 4(B)(1). Reclaim: 4(D)(1). Ineligible: 4(D)(2). Nothing to click here.' },
    { at: page.getByLabel('Reason'), text: 'For Reverse, Disallow or Ineligible: pick the reason first, then click the button.' },
    { at: text('suggested', true), closest: 'td', text: '"suggested": our default, until somebody picks a decision.' },
  ] });

await page.getByRole('link', { name: 'Back to GSTR-3B' }).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500);

// ── Part E ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'E', title: 'Step 4 · Review',
  from: 'Click Back to GSTR-3B on ITC Position (previous page), then Next · Review at the bottom of the ITC step.',
  marks: [
    { at: text(/Differences from portal draft/i), closest: CARD, text: 'How many lines differ from the draft the portal makes itself from the GSTR-1 and 2B.' },
    { at: page.getByTestId('notice-risk-tile'), text: 'Notice risk: Clear, or how many checks to look at. Click it to see the checks.' },
    { at: text('Upload summary', true), closest: CARD, text: 'Each line: the portal\'s draft against what we will save. "We changed" marks a line we fill differently, with why.' },
    { at: btn(/Next · Offset/), text: 'Click Next · Offset & pay.' },
  ] });
await page.getByTestId('notice-risk-tile').click(); await page.getByTestId('notice-risk-checks').waitFor(); await sleep(800);
await cap({ part: 'E', title: 'Review: the notice checks', area: [page.getByTestId('notice-risk-tile'), page.getByTestId('notice-risk-checks')], areaPad: 14,
  from: 'Click the Notice risk tile on Review (previous page). Click it again to hide the checks.',
  marks: [
    { at: page.getByTestId('notice-risk-checks').getByText('GSTR-1 and 1A against this 3B', { exact: true }), text: 'Less tax in the 3B than in the GSTR-1 brings a DRC-01B.' },
    { at: page.getByTestId('notice-risk-checks').getByText('Credit claimed against the 2B', { exact: true }), text: 'More credit than the 2B brings a DRC-01C.' },
    { at: page.getByTestId('notice-risk-checks').getByText(/Reverse charge paid against/), text: 'Reverse-charge credit claimed against the tax paid on it.' },
  ] });
// ── Part F ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · Offset/).click(); await btn(/Next · File/).waitFor({ timeout: 90_000 }); await sleep(2000);
await cap({ part: 'F', title: 'Offset and pay',
  from: 'Click Next · Offset & pay on Review (previous page).',
  marks: [
    { at: page.getByTestId('cash-banner'), text: 'Cash still to deposit: ₹5,000, by head (IGST here). Filing opens when it is 0.' },
    { at: text('6.1 · ITC utilisation', true), closest: CARD, text: '6.1: tax paid through credit, head by head. The boxes can be changed by hand.' },
    { at: page.getByTestId('credit-available'), text: 'Credit available, and what is left after the offset. A grid changed by hand gets a Reset button.' },
    { at: btn('Pay on the GST portal'), text: 'Click Pay on the GST portal: the portal\'s payment page opens in a new tab. Create and pay the challan there.' },
    { at: btn('Refresh ledgers'), also: page.getByTestId('ledgers-read-at'), text: 'Back here, click Refresh ledgers to read the cash ledger again. Beside it: when the ledgers were last read.' },
  ] });
const row = (t: string) => page.locator('tr', { hasText: t }).first();
await cap({ part: 'F', title: 'Paid in cash', scrollTo: text('6.2 · Paid in cash', true), top: 110,
  from: 'Same page, scrolled down to 6.2.',
  marks: [
    { at: text('6.2 · Paid in cash', true), wide: 700, text: '6.2: what is paid in cash.' },
    { at: row('Other than RCM, from the grid'), text: 'Cash needed for tax: ₹10,000.' },
    { at: row('Cash ledger balance, tax'), text: 'Already in the cash ledger: ₹5,000.' },
    { at: row('Short on tax'), text: 'To deposit: ₹5,000.' },
    { at: page.getByRole('button', { name: 'Add interest' }), text: 'Add interest: opens the interest and late-fee rows, to add interest over the portal\'s own 5.1. They show by themselves when there is a figure.' },
    { at: row('Shortfall, all heads'), text: 'Total still to deposit, all heads.' },
  ] });

/*
 * THE PAYMENT, ON SCREEN (13 Dec 2026). With the stand-in portal on, Pay on the GST portal opens a stand-in for the
 * portal's payment page (the API's /gstr3b/stub/payment). It is opened in this tab rather than a new one, so the
 * video shows it: a second tab is recorded as a second video.
 */
await page.evaluate(() => { window.open = ((u?: string | URL) => { if (u) location.href = String(u); return null; }) as typeof window.open; });
await page.getByTestId('cash-banner').getByRole('button', { name: /Pay on the GST portal/ }).click();
await page.getByTestId('stub-pay').waitFor({ timeout: 30_000 }); await sleep(800);
await cap({ part: 'F', title: 'Paying the challan', full: true,
  from: 'Click Pay on the GST portal in the banner on Offset and pay (previous page). The portal\'s payment page opens; this test copy opens a stand-in for it.',
  marks: [
    { at: page.locator('table').first(), text: 'The challan by head: ₹5,000 IGST, the shortfall Offset and pay showed. Create the same on the portal.' },
    { at: page.getByTestId('stub-pay'), text: 'Pay. On this test copy nothing is paid anywhere: the amount is added to the client\'s cash ledger.' },
  ] });
await page.getByTestId('stub-pay').click(); await page.getByTestId('stub-paid').waitFor({ timeout: 30_000 }); await sleep(800);
await cap({ part: 'F', title: 'Challan paid', full: true,
  from: 'Click Pay on the payment page (previous page).',
  marks: [
    { at: page.getByTestId('stub-paid'), text: 'Payment successful, with the CIN. Go back to AuditGlide and click Refresh ledgers.' },
  ] });
await page.goto(`${BASE}/cases/${c.caseId}/gstr3b?step=offset`); await page.getByTestId('cash-banner').waitFor({ timeout: 60_000 }); await sleep(1200);
await narrate('Back in AuditGlide, on Offset and pay. Click Refresh ledgers.');
await btn('Refresh ledgers').click();
await text(/Cash shortfall is 0/).waitFor({ timeout: 60_000 }); await sleep(1500);
await cap({ part: 'F', title: 'After the deposit',
  from: 'Back on Offset and pay, click Refresh ledgers in the banner.',
  marks: [
    { at: page.getByTestId('cash-banner'), text: 'Cash shortfall is 0: the cash ledger now holds ₹10,000 and covers the liability. The buttons go.' },
    { at: strip, wide: 900, text: 'Offset and pay is ticked. Next · File is at the bottom of the page.' },
  ] });

// ── Part G ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · File/).click(); await page.getByRole('radio', { name: 'Through AuditGlide' }).waitFor({ timeout: 90_000 }); await sleep(1200);
await page.getByRole('radio', { name: 'Through AuditGlide' }).click(); await btn(/Save on the portal/).waitFor({ timeout: 30_000 }); await sleep(2000);
await cap({ part: 'G', title: 'Ready to file',
  from: 'Scroll down and click Next · File at the bottom of Offset and pay (previous page).',
  marks: [
    { at: page.getByRole('radiogroup', { name: 'How this client files' }), text: 'How this client files, chosen once: Through AuditGlide, or JSON upload (download the file, file it on the portal, record the ARN).' },
    { at: page.getByTestId('filing-summary'), text: 'What is being filed: ₹50,000 liability, ₹40,000 from credit, ₹10,000 from cash.' },
    { at: page.getByTestId('client-connected'), text: '1 · Connect the client: the client\'s login code. If it is not in, this step has Send code to client, then Code and Connect, as in GSTR-1.' },
    { at: btn('Save on the portal'), text: '2 · Click Save on the portal: the return goes to the portal and is read back.' },
    { at: page.getByTestId('breakup-line'), text: '3 · File. Under it, the tax by the period it relates to: all of it this month here. Add an earlier period opens the month and the heads.' },
  ] });
await btn(/Save on the portal/).click(); await page.getByTestId('saved-check').waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'G', title: 'Saved, and what the portal holds', scrollTo: page.getByTestId('filing-card'), top: 120,
  from: 'Same page, after Save on the portal.',
  marks: [
    { at: page.getByTestId('saved-check'), text: 'Read back from the portal after the save, beside what we prepared. A line that differs is in red.' },
    { at: btn(/Pay and send signing code/), text: 'Click Pay and send signing code: the portal sets off the credit and the cash, takes the breakup, and sends a signing code to the authorised signatory\'s mobile and email.' },
  ] });
await btn(/Pay and send signing code/).click(); await page.getByLabel('Signing code').waitFor({ timeout: 90_000 }); await sleep(1200);
await page.getByLabel('Signing code').fill('123456'); await sleep(600);
await cap({ part: 'G', title: 'File with the signing code', scrollTo: page.getByTestId('step-file'), top: 300,
  from: 'Same page, after Pay and send signing code.',
  marks: [
    { at: page.getByTestId('step-file'), text: 'When it was paid and settled, and when the breakup and the signing code were sent.' },
    { at: page.getByLabel('Signing code'), text: 'Type the signing code the signatory received: the new one, not the client\'s login code.' },
    { at: btn('File the return'), text: 'Click File the return.' },
    { at: btn('Send signing code again'), text: 'Click Send signing code again if the first code expired.' },
  ] });

// ── Part H ───────────────────────────────────────────────────────────────────────────────────────────────
await btn('File the return').click(); await text(/GSTR-3B filed/).waitFor({ timeout: 120_000 }); await sleep(2500);
await cap({ part: 'H', title: 'Filed',
  from: 'Click File the return with the signing code typed (previous page). This replaces the steps once the portal returns the ARN.',
  marks: [
    { at: text(/GSTR-3B filed for/), closest: CARD, text: 'Filed, with the date and the ARN.' },
    { at: text(/Liability discharged/i), also: text(/Negative liability used/i), closest: CARD, text: 'The liability and how it was paid.' },
    { at: btn(/Acknowledgement and computation/), text: 'Click to download one PDF for the client: the ARN, how the liability was paid, Table 3.1 and Table 4.' },
    { at: btn('Send on WhatsApp'), also: btn('Email'), text: 'Sending from here is not switched on yet. Download the PDF and send it.' },
    { at: text('What closed with this filing', true), closest: CARD, text: 'What closed with this filing.' },
    { at: text('Carried forward', true), closest: CARD, text: 'What carries into the next return. The two buttons open ITC Position for this month or the next.' },
    { at: text(/Completed - Pending Verification/), text: 'The case moves to Completed - Pending Verification.' },
  ] });

await narrate('That is the whole return: data, outward, I T C, review, offset and pay, and file.');
await finish();
console.log('done');
