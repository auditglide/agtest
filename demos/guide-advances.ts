/**
 * Team brief · Advance receipts, five pages: getting there, the advances in the GSTR-1, the advances page, using an advance and
 * the checks, and the year (GSTR-9 Table 4F). Captured from DEV, not the demo seed.
 * Sample: Gupta Sunrise Exports Pvt Ltd, October 2026. Two advances from Zoho Books received in September
 * (₹50,000 at 18% Maharashtra, ₹10,000 at 12% Karnataka) and one typed (₹10,000 at 18% Delhi); in October
 * ₹40,000 and ₹10,000 set against invoices and ₹5,000 refunded; ₹15,000 open, which is GSTR-9 Table 4F.
 * Usage: GUIDE_OUT=<dir> GUIDE_LOGIN=<file with EMAIL= and PASSWORD=> npx tsx demos/guide-advances.ts
 */
import { readFileSync } from 'node:fs';
import { openGuide, btnOf, type GuideMeta } from './guide-lib.js';
import { sleep } from './lib.js';

const APP = 'https://devapp.auditglide.com';
const GUPTA = '20e07f0a-7635-4d37-a850-28f83e5ce868';
const OCT_CASE = 'd1ab9515-d77c-46a1-b956-fc3a2dd3b14f';
const login = Object.fromEntries(readFileSync(process.env.GUIDE_LOGIN!, 'utf8').split('\n').filter((l) => l.includes('='))
  .map((l) => { const i = l.indexOf('='); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; })) as Record<string, string>;

export const meta: GuideMeta = {
  file: 'Advance_receipts_team_brief',
  title: 'Advance receipts',
  subtitle: 'Team brief · AuditGlide · 25 November 2026',
  sample: 'Gupta Sunrise Exports Pvt Ltd, October 2026, on dev.',
  footer: 'Advance receipts · team brief · Gupta Sunrise Exports Pvt Ltd, October 2026, on dev',
  parts: [{ id: 'A', title: 'Advance receipts', lead: '' }],
  compact: true,
};

const { page, cap, finish } = await openGuide(process.env.GUIDE_OUT!, meta);
const fail = async (e: unknown) => { console.error(e); await page.screenshot({ path: `${process.env.GUIDE_OUT}/FAILED.png` }).catch(() => undefined); await finish(); process.exit(1); };
process.on('unhandledRejection', fail);
const text = (t: string | RegExp, exact = false) => page.getByText(t, { exact }).first();
const go = async (url: string) => {
  for (let i = 0; ; i++) {
    try { await page.goto(APP + url); break; } catch (e) { if (i === 2) throw e; await sleep(3000); }
  }
  await page.waitForLoadState('networkidle').catch(() => undefined);
};

await go('/login');
await page.fill('input[name="email"]', login.EMAIL!);
await page.fill('input[type="password"]', login.PASSWORD!);
await page.keyboard.press('Enter');
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 30_000 });

// ── 0 · Getting there ────────────────────────────────────────────────────────────────────────────────────
await go(`/clients/${GUPTA}`);
const fileGstr1 = page.getByTestId(`client-return-${OCT_CASE}`);
await fileGstr1.waitFor({ timeout: 60_000 }); await sleep(1500);
await cap({ part: 'A', title: 'Getting to the advances', full: true,
  from: 'Click Clients in the left menu, under Clients & Billing, then the client: here Gupta Sunrise Exports Pvt Ltd.',
  marks: [
    { at: page.getByTestId('nav-clients'), text: 'Clients: the firm\'s clients. Click the client to open its page.', pad: 4 },
    { at: page.getByText('Gupta Sunrise Exports Pvt Ltd', { exact: true }).nth(1), text: 'The client\'s page, with its open returns at the top.' },
    { at: fileGstr1, text: 'Click File GSTR-1 · Oct 2026. The month\'s GSTR-1 opens; the Advances box is at the foot of step 4, Fix gaps (next page).' },
  ],
  note: { title: 'Every way into the advances page', lines: [
    'From the client: Clients, the client, File GSTR-1 for the month, then Link by hand on the advances page at the foot of the Advances box.',
    'From the case: the client\'s GSTR-1 case for the month, Start on GSTR-1 Preparation, then the same link.',
    'From Sales vs GSTR-1: Carried into a later return. Pick the client and month at the top of the page.',
    'From the notification when the client uploads an advance register asked for with Ask the client: it opens the page for that client and month.',
    'There is no entry for it in the left menu.',
  ] } });

// ── 1 · The GSTR-1 ───────────────────────────────────────────────────────────────────────────────────────
await fileGstr1.click();
await page.waitForURL(/\/gstr1/);
const panel = page.getByTestId('advances-panel');
await panel.waitFor({ timeout: 60_000 }); await sleep(1500);
const suggestions = panel.getByTestId('adv-suggestion');
const linked = panel.getByTestId('adv-linked');
await cap({ part: 'A', title: 'Advances in the GSTR-1', area: panel, scrollTo: panel, top: 70,
  from: 'Clicked File GSTR-1 · Oct 2026 on the client\'s page (previous page). The Advances box is at the foot of step 4, Fix gaps.',
  marks: [
    { at: panel.getByTestId('adv-11a'), also: panel.getByTestId('adv-11b'), text: '11A and 11B this return carries. They go into the JSON and the offline-tool workbook when the return is approved.', pad: 6 },
    { at: panel.getByText(/comes out at/), text: 'Red stops approval. Here October\'s ₹5,000 refund is more than October\'s advances for Karnataka 12%, so that 11A row is negative.' },
    { at: panel.getByTestId('adv-unfiled'), text: 'Amber is a warning: these advances are in 11A of September\'s GSTR-1, which is not filed yet.' },
    { at: suggestions.first(), also: suggestions.last(), text: 'To confirm: Accept, or Not against this invoice. A rejected pair is remembered and never suggested again.' },
    { at: linked.first(), also: linked.last(), text: 'Linked this month: from Zoho Books, or matched automatically. Undo takes a link back.' },
    { at: panel.getByText('Still open', { exact: true }), also: panel.getByText('Link by hand on the advances page'), text: 'Advances with something left. The link opens the advances page (next page).' },
  ],
  note: { title: 'How 11A and 11B are worked out', lines: [
    '11A for a month = advances received that month, less any part already used by an invoice of the same month, less refunds made that month. By place of supply and rate.',
    '11B for a month = the part of earlier advances (opening balances included) used by invoices raised this month.',
    'The invoice stays at full value in B2B / B2C. Only the tax on the advance moves.',
    'Worked out from the advances every time the page is read, so a link made after the return was built shows at once.',
    'Matching when the month\'s invoices are read: same GSTIN with one open advance at that rate and place is linked; several advances are suggested oldest first; no GSTIN is matched by customer name and suggested.',
    'B2C small invoices lose their names in the return, so they are linked by hand on the advances page.',
  ] } });

// ── 2 · The advances page ────────────────────────────────────────────────────────────────────────────────
await panel.getByText('Link by hand on the advances page').click();
await page.waitForURL(/carry-forward/);
const ledger = page.getByTestId('advances-ledger');
await ledger.getByTestId('adv-row-1').waitFor({ timeout: 60_000 }); await sleep(1500);
const row1 = ledger.getByTestId('adv-row-1');
await cap({ part: 'A', title: 'The advances page', area: ledger, scrollTo: ledger, top: 96,
  from: 'Clicked Link by hand on the advances page, at the foot of the Advances box (previous page). Carried into a later return on Sales vs GSTR-1 opens it too.',
  marks: [
    { at: btnOf(page, 'Import register'), also: btnOf(page, 'Ask the client'), text: 'Import register reads the client\'s Excel register from their documents. Ask the client sends a Document Request for it; accepting the upload imports it.' },
    { at: ledger.getByText(/^11A · /), also: ledger.getByText(/^11B · /), closest: '.ml-auto', text: 'This month\'s 11A and 11B: the same figures as in the GSTR-1.' },
    { at: row1, text: 'One advance: voucher, date, customer, place and rate, taxable value, tax, and Left. The Zoho Books tag says where it came from.' },
    { at: row1.getByRole('button', { name: 'Set against invoice' }), also: row1.getByRole('button', { name: 'Refund' }), text: 'Use it against an invoice, or refund what is left (next page).' },
    { at: ledger.getByTestId('adv-voucher'), also: ledger.getByTestId('adv-save'), text: 'Type one in. Opening balance for advances received before the client came on; Goods for goods advances.' },
  ],
  note: { title: 'Where advances come from, and how they are kept', lines: [
    'Three ways in: Zoho Books (read with the month\'s invoices, with what Zoho applied each receipt to), the client\'s register (any columns; the layout is remembered), or typed here.',
    'Each advance goes into the month of its receipt date, whatever month it was imported against.',
    'A register row is skipped, and listed with its row number, if it has no date, amount or rate, an invalid GSTIN, or a tax that is not a GST rate of the taxable value.',
    'Importing the same month again replaces what the last import added, except advances already used.',
    'Left = the advance less everything used from it. It is never stored, so it cannot drift.',
    'Opening balances never go into 11A; their later use goes into 11B. Goods advances carry no tax and are in neither table.',
  ] } });

// ── 3 · Using an advance ─────────────────────────────────────────────────────────────────────────────────
await row1.getByLabel('Show uses').click();
await ledger.getByTestId('adv-row-2').getByLabel('Show uses').click();
await row1.getByRole('button', { name: 'Set against invoice' }).click();
await ledger.getByTestId('use-ref').waitFor();
await cap({ part: 'A', title: 'Using an advance, and the checks', area: ledger, scrollTo: ledger, top: 96,
  from: 'On the same page, clicked the arrow at the start of advances 1 and 2 to show their uses, then Set against invoice on advance 1.',
  marks: [
    { at: ledger.getByTestId('use-ref'), also: ledger.getByTestId('use-save'), closest: 'tr', text: 'Set against invoice: the invoice number, its date, and how much of the advance to use (it starts at what is left).' },
    { at: ledger.getByText(/^Against INV-000005/), text: 'Each use is its own record: the invoice, its month, the amount and tax, where it came from, who and when.' },
    { at: ledger.getByText(/^Refunded/), text: 'A refund closes what is left without an invoice. It comes off 11A of the month it is made.' },
  ],
  note: { title: 'The checks', lines: [
    'Refused: more than is left of the advance.',
    'Refused: more than the invoice\'s taxable value, less what is already set against that invoice.',
    'Refused: an invoice or refund dated before the advance.',
    'Refused: a different customer (both GSTINs present and different), or a goods advance.',
    'Refused: anything dated in a month whose GSTR-1 is approved or filed. No new use, undo, advance or deletion there.',
    'Warned: a different rate or place of supply from the invoice; an advance whose month\'s GSTR-1 is not filed yet.',
    'Zoho Books: each pull follows Zoho. A use removed in Zoho after that month\'s GSTR-1 is approved stays, with a note on the advance.',
    'A refund larger than the month\'s advances at that place and rate makes 11A negative and stops approval. The correct reporting is with the CA.',
  ] } });

// ── 4 · The year ─────────────────────────────────────────────────────────────────────────────────────────
await btnOf(page, 'Cancel').click();
const year = page.getByTestId('advances-year');
await year.getByTestId('year-4f').waitFor({ timeout: 60_000 });
await cap({ part: 'A', title: 'The year: filed against ours, and GSTR-9 Table 4F', area: year, scrollTo: year, top: 96,
  from: 'Scrolled down on the same page, below the advances.',
  marks: [
    { at: year.getByTestId('year-filed'), text: 'Each month: 11A and 11B as filed, beside ours. Same or Differs; No filed copy when we have not fetched that month\'s filed GSTR-1.' },
    { at: year.getByTestId('year-4f'), text: 'GSTR-9 Table 4F: advances received this year and still open on 31 March, with the tax.' },
    { at: text(/^11A less 11B, from advances/), also: year.getByTestId('year-filed-net'), closest: '.rounded-lg', text: '11A less 11B for the year, ours and as filed, to check 4F against.' },
    { at: year.getByTestId('year-download'), text: 'Download: the list behind 4F as a CSV.' },
  ],
  note: { title: 'How the year is worked out', lines: [
    '4F = the taxable value still open on 31 March of advances received in the financial year, with its tax.',
    'Advances from an earlier year still open are listed apart: their tax was in that year\'s 11A, so they are not in this year\'s 4F.',
    '4F equals 11A less 11B for the year, unless an opening balance or last year\'s advance was used this year (in 11B, never in this year\'s 11A).',
    'Filed figures are read from the GSTR-1 summary fetched from the portal. Amendments to earlier months are shown on a line of their own.',
    'Months with nothing on either side are left out.',
    'Here: ₹70,000 received in September; in October ₹50,000 used and ₹5,000 refunded; ₹15,000 open, which is 4F.',
  ] } });

await finish();
