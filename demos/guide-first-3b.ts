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
    { id: 'C', title: 'Step 2 · Outward supplies', lead: 'Table 3.1 from the filed GSTR-1 and 1A, reverse charge from the books, and Table 5.' },
    { id: 'D', title: 'Step 3 · Eligible ITC', lead: 'Table 4, summed from the credit decision on each purchase.' },
    { id: 'E', title: 'Step 4 · Review', lead: 'What will be saved against the portal\'s own draft, and the checks that bring a notice after filing.' },
    { id: 'F', title: 'Step 5 · Offset and pay', lead: 'Credit is set off first. A cash shortfall is paid by challan on the GST portal, then the ledgers are read again.' },
    { id: 'G', title: 'Step 6 · File on the portal', lead: 'Save, pay and settle, confirm the breakup, and file with the code the authorised signatory receives.' },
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
        'Reverse-charge purchases not confirmed.',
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

const { page, cap, finish } = await openGuide(process.env.GUIDE_OUT!, meta);
const btn = (n: RegExp | string) => btnOf(page, n);
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const fail = async (e: unknown) => { console.error(e); await page.screenshot({ path: `${process.env.GUIDE_OUT}/FAILED.png` }).catch(() => undefined); await finish(); process.exit(1); };
process.on('unhandledRejection', fail);

// ── Part A ───────────────────────────────────────────────────────────────────────────────────────────────
await page.goto(`${BASE}/login`); await page.getByPlaceholder('you@yourfirm.com').waitFor(); await sleep(800);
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
const dline = (k: string) => page.getByTestId(`line-${k}`).first();
await cap({ part: 'B', title: 'Step 1 · Data',
  from: 'Click Open on the case\'s GSTR-3B card (previous page). The GSTR-3B screen opens on Data.',
  marks: [
    { at: strip, wide: 900, text: 'Six steps: Data, then the five filing steps. A step is ticked once it is finished; click any step to open it.' },
    { at: dataCard.getByText('What this return is built from', { exact: true }), also: dataCard.getByText(/^As held now/), text: 'What the return is built from, as held now: what the nightly read brought in.' },
    { at: dline('gstr1'), text: 'GSTR-1: filed, as the portal shows it, with when it was read.' },
    { at: dline('ims'), text: 'IMS: read from the portal and compared with the 2B. Not read yet here.' },
    { at: dline('gstr2b'), text: 'GSTR-2B: the credit side of the return.' },
    { at: dline('ledgers'), text: 'The credit and cash ledgers the offset and the challan use.' },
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
    { at: dline('ims'), text: 'IMS matches the 2B: nothing rejected or kept pending is still in it.' },
    { at: btn(/Read the portal again/), text: 'Read the portal again after the client files, or after a challan is paid.' },
    { at: btn(/Next · Outward/), text: 'Next · Outward opens step 2. It waits only for a GSTR-1 and a 2B.' },
  ] });

const regCard = page.getByTestId('purchase-register-card');
await cap({ part: 'B', title: 'The purchase register', scrollTo: regCard, top: 120,
  from: 'Same Data step, scrolled down. Purchase vs 2A/2B shows the same card.',
  marks: [
    { at: regCard.getByText(/^Purchase register · /), also: regCard.getByText(/purchases? · /).first(), text: 'The month\'s purchase register: how many purchases, where they came from and when.' },
    { at: regCard.getByText(/^From /), text: 'The file it was imported from. Click View to open it; See the purchases opens Purchase vs 2A/2B for the month.' },
    { at: regCard.getByRole('button', { name: /Import/ }), text: 'Import register reads a new file for the month. Purchases added here stay.' },
    { at: regCard.getByRole('button', { name: /Upload bills/ }), text: 'Upload bills the books missed, PDF or photo. AI reads each one; check it beside the bill and click Add to the register.' },
    { at: regCard.getByRole('button', { name: /Type one in/ }), text: 'Type one in: supplier, invoice, amounts, reverse charge. Invoice, credit note or debit note.' },
  ] });

await regCard.getByRole('button', { name: /Type one in/ }).click(); await page.getByRole('dialog').waitFor(); await sleep(900);
const typeIn = page.getByRole('dialog');
await cap({ part: 'B', title: 'Adding a purchase the books missed', area: typeIn, areaPad: 14,
  from: 'Click Type one in on the Purchase register card (previous page). Upload bills opens the same window, filled in from the bill, with the bill beside it.',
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
const rcmRow = page.getByTestId('line-rcm');
await cap({ part: 'C', title: 'Step 2 · Outward',
  from: 'Close the window, then click Next · Outward on Data.',
  marks: [
    { at: rcmRow, text: 'Reverse charge, from the client\'s books: purchases from unregistered suppliers and imports of services are not on the portal. Click Confirm.' },
    { at: text(/Liability agrees with GSTR-1/), closest: BANNER, text: 'Our 3.1 against the filed GSTR-1 and 1A.' },
    { at: text(/3\.1 · Outward and reverse-charge/), closest: CARD, text: 'Table 3.1. Lines from GSTR-1 and 1A are locked; 3.1(d) comes from the books.' },
    { at: text(/5 · Exempt, nil-rated/), closest: CARD, text: 'Table 5: type exempt, nil-rated and non-GST purchases, then click Confirm, zeros included.' },
    { at: text('Need to change an outward figure?', true), closest: CARD, text: 'A wrong outward figure is corrected in GSTR-1A, not here.' },
  ] });

await rcmRow.getByRole('button', { name: 'Confirm' }).click(); await text('Confirm reverse-charge purchases', true).waitFor(); await sleep(1200);
const dialog = page.getByRole('dialog');
await cap({ part: 'C', title: 'Confirm reverse-charge purchases',
  from: 'Click Confirm on the reverse-charge line of Outward (previous page). This window opens.',
  marks: [
    { at: dialog.getByText('Confirm reverse-charge purchases', { exact: true }), also: dialog.getByText(/Your books show/), text: 'Used in 3.1(d) and 4(A)(3). Filled in from the purchase register\'s reverse-charge rows: none this month.' },
    { at: dialog.getByText('Taxable value', { exact: true }), also: dialog.getByText(/^Total tax/), text: 'Taxable value and tax by head. Leave the zeros, or type the real figures if the books missed a purchase.' },
    { at: dialog.getByRole('button', { name: 'Confirm' }), text: 'Click Confirm.' },
  ] });
await dialog.getByRole('button', { name: 'Confirm' }).click(); await sleep(2500);

await btn(/6 File/).click(); await text(/Not ready to file/).waitFor({ timeout: 90_000 }); await sleep(1200);
await cap({ part: 'C', title: 'If File is opened too early',
  from: 'Click 6 File on the step strip before the earlier steps are finished.',
  marks: [
    { at: text(/Not ready to file/), closest: BANNER, text: 'Not ready to file: what blocks filing. Here, the cash shortfall of ₹5,000.' },
    { at: btn(/Go to Offset/), text: 'Click Go to Offset to clear it.' },
    { at: page.getByTestId('gate-warnings'), text: 'Worth a look, not blocking: warnings. Here, Table 5 not confirmed. Filing goes ahead without them.' },
    { at: page.getByTestId('gate-warnings').getByRole('button', { name: /Go to Outward/ }), text: 'Each warning has its own Go to button.' },
    { at: text('Four steps on the portal', true), closest: CARD, text: 'The portal steps stay closed until nothing blocks.' },
  ] });

await page.getByTestId('gate-warnings').getByRole('button', { name: /Go to Outward/ }).click(); await btn(/Next · ITC/).waitFor({ timeout: 90_000 }); await sleep(1000);
await btn(/Confirm, zeros included/).click(); await sleep(2500);
await cap({ part: 'C', title: 'Outward done',
  from: 'Click Go to Outward on the File step, then Confirm, zeros included on Table 5.',
  marks: [
    { at: rcmRow, text: 'Reverse charge confirmed as nil.' },
    { at: text(/5 · Exempt, nil-rated/), closest: CARD, text: 'Table 5 confirmed, with the time.' },
    { at: strip, wide: 900, text: 'Outward is ticked.' },
    { at: btn(/Next · ITC/), text: 'Click Next · ITC.' },
  ] });

// ── Part D · Step 3, ITC ─────────────────────────────────────────────────────────────────────────────────
await btn(/Next · ITC/).click(); await btn(/Next · Review/).waitFor({ timeout: 90_000 }); await sleep(1500);
const itcRow = page.getByTestId('line-itc');
await cap({ part: 'D', title: 'Step 3 · ITC',
  from: 'Click Next · ITC on Outward (previous page).',
  marks: [
    { at: itcRow, text: 'Credit decision on each purchase: a bill in the 2B and the books is claimed by default. Only the exceptions need a look. Click View to see them in ITC Position.' },
    { at: text('ITC as per 2B', true), closest: CARD, text: 'The month\'s 2B: ordinary credit, imports and ISD.' },
    { at: text(/Net ITC · 4C/), closest: CARD, text: '4(C): the net credit that goes to the offset.' },
    { at: text('4 · Eligible ITC', true), closest: CARD, text: 'Table 4 from the decision on each purchase. To change a figure, change the decision in ITC Position.' },
    { at: text('Portal will check', true), closest: CARD, text: 'The portal\'s checks on Table 4: 6 of 6 pass.' },
  ] });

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
await cap({ part: 'D', title: '2B against credit claimed', scrollTo: text('2B vs ITC claimed', true), top: 140,
  from: 'Scroll up and click Back to GSTR-3B on ITC Position; the ITC step opens again. Scrolled down here.',
  marks: [
    { at: text('2B vs ITC claimed', true), closest: CARD, text: '2B against credit claimed, month by month and for the year so far.' },
    { at: btn(/Next · Review/), text: 'Click Next · Review.' },
  ] });

// ── Part E ───────────────────────────────────────────────────────────────────────────────────────────────
await btn(/Next · Review/).click(); await btn(/Next · Offset/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'E', title: 'Step 4 · Review',
  from: 'Click Next · Review on ITC (previous page).',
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

demoData('deposit 6 5000');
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
    { at: text('Upload preference', true), closest: CARD, text: 'Click File through AuditGlide: we save, pay and file on the portal, with the client\'s login code and a signing code the authorised signatory receives. Or click Download the JSON and file on the portal yourself.' },
    { at: text('You are filing', true), closest: CARD, text: 'The liability and how it is paid: ₹40,000 from credit, ₹10,000 from cash.' },
    { at: text('Tax liability breakup', true), closest: CARD, text: 'The tax by the period it relates to. All of it is this period here; to add an earlier period, type the month and the heads, then click Add an earlier period.' },
    { at: text('Authorised signatory', true), closest: CARD, text: 'The authorised signatory on record.' },
    { at: page.getByTestId('client-connected'), text: 'Client connected: the client\'s login code is in. If not, this line has Send code to client, then Code and Connect, as in GSTR-1; the steps wait until then.' },
    { at: text('Four steps on the portal', true), closest: CARD, text: 'The four portal steps, done in order, one button each.' },
    { at: btn('Save on the portal'), text: 'Click Save on the portal: step 1.' },
    { at: text('Nothing sent yet.', true), closest: BANNER, text: 'Where the filing stands.' },
  ] });
await btn(/Save on the portal/).click(); await text(/Pay and settle/).first().waitFor(); await sleep(6000);
await btn(/Pay and settle/).click(); await sleep(6000);
await btn(/Confirm the breakup/).click(); await btn(/Send signing code/).waitFor({ timeout: 90_000 }); await sleep(1500);
await cap({ part: 'G', title: 'Saved, paid and the breakup confirmed',
  from: 'Same page. Click Save on the portal, then Pay and settle, then Confirm the breakup; the button changes after each.',
  marks: [
    { at: text('Save GSTR-3B', true), also: text('Confirm the liability breakup', true), wide: 780, text: 'Each step is ticked with its time once the portal confirms it. Pay and settle sets off the credit and the cash.' },
    { at: text('On the portal', true), also: text('Add an earlier period', true), text: 'The breakup as the portal shows it after payment.' },
    { at: btn(/Send signing code/), text: 'Click Send signing code: a new code goes to the authorised signatory\'s registered mobile and email, to sign the return.' },
    { at: text(/Ready to file\. Send signing code/), closest: BANNER, text: 'Ready to file.' },
  ] });
await btn(/Send signing code/).click(); await page.getByLabel('Signing code').waitFor({ timeout: 60_000 }); await sleep(1200);
await page.getByLabel('Signing code').fill('123456'); await sleep(600);
await cap({ part: 'G', title: 'File with the signing code',
  from: 'Same page, after Send signing code.',
  marks: [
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

await finish();
console.log('done');
