/** The parts of a filing every journey repeats, so each script says only what is special about it. */
import type { Page } from '@playwright/test';
import { caption, sleep, openCase, ensureSignedIn, type Creds } from './lib.js';

export const btn = (page: Page, name: RegExp | string) => page.getByRole('button', { name }).first();

/** The reverse-charge line of the case panel, as text, so a reload can be told from the old render. */
async function rcmLine(page: Page): Promise<string> {
  const body = await page.locator('body').innerText().catch(() => '');
  const i = body.indexOf('Reverse-charge purchases confirmed');
  return i >= 0 ? body.slice(i, i + 200).replace(/\s+/g, ' ') : '';
}

/** On the case panel: IMS confirmed as no changes, reverse charge confirmed from the dialog as it is pre-filled. */
export async function confirmUpstream(page: Page, o: { ims?: boolean; rcm?: boolean; rcmNote?: string } = {}): Promise<void> {
  if (o.ims !== false && await btn(page, 'No IMS changes').isVisible().catch(() => false)) {
    await caption(page, 'Confirm there were no IMS actions this month.', 'The IMS line turns confirmed.', 1200);
    await btn(page, 'No IMS changes').click(); await sleep(2500);
  }
  // A quarterly filer confirms each month of the quarter in turn: the panel offers the first month still missing.
  for (let i = 0; i < 4 && o.rcm !== false; i++) {
    const panelConfirm = page.getByRole('button', { name: 'Confirm', exact: true }).first();
    if (!(await panelConfirm.isVisible().catch(() => false))) break;
    await caption(page, i === 0 ? 'Confirm the reverse-charge purchases.' : 'Confirm the next month of the quarter.', o.rcmNote ?? 'The dialog is pre-filled from the books; confirming sets 3.1(d) and 4(A)(3).', 1200);
    await panelConfirm.click();
    const dialog = page.getByRole('dialog');
    await dialog.waitFor({ timeout: 20_000 }); await sleep(1500);
    const lineBefore = await rcmLine(page);
    await dialog.getByRole('button', { name: 'Confirm', exact: true }).click();
    await dialog.waitFor({ state: 'hidden', timeout: 30_000 });
    // The panel keeps showing the old data while it reloads, so wait until the reverse-charge line has changed.
    const until = Date.now() + 150_000;
    while (Date.now() < until && (await rcmLine(page)) === lineBefore) await sleep(1000);
    await sleep(1500);
  }
}

/** Outward → ITC → Review → Offset → File, confirming Table 5 (and export notes if asked) and signing off. */
export async function throughSteps(page: Page, o: { notes?: boolean; outwardNote?: string; itcNote?: string; offsetNote?: string } = {}): Promise<void> {
  await btn(page, /Start filing/).click();
  await btn(page, /Next · ITC/).waitFor({ timeout: 150_000 });
  if (o.outwardNote) await caption(page, 'Outward, from the filed GSTR-1.', o.outwardNote, 5000);
  if (await btn(page, /Enter, zeros included/).isVisible().catch(() => false)) {
    await caption(page, 'The credit notes: none are against exports or SEZ supplies.', 'Entered as zeros; nothing moves to 3.1(b).', 1200);
    await btn(page, /Enter, zeros included/).click(); await sleep(2500);
  }
  if (await btn(page, /Confirm, zeros included/).isVisible().catch(() => false)) {
    await caption(page, 'Table 5: no exempt, nil-rated or non-GST purchases.', 'Table 5 turns confirmed.', 1200);
    await btn(page, /Confirm, zeros included/).click(); await sleep(2500);
  }
  await btn(page, /Next · ITC/).click();
  await btn(page, /Next · Review/).waitFor({ timeout: 150_000 });
  if (o.itcNote) await caption(page, 'ITC: Table 4 as it will be filed.', o.itcNote, 6000);
  await btn(page, /Next · Review/).click();
  await btn(page, /Next · Offset/).waitFor({ timeout: 150_000 });
  await caption(page, 'Review, then sign off.', 'Our upload against the portal draft, each difference explained. The sign-off is tied to these figures.', 3000);
  await btn(page, 'Mark reviewed').click(); await sleep(2500);
  await btn(page, /Next · Offset/).click();
  await btn(page, /Next · File/).waitFor({ timeout: 150_000 });
  if (o.offsetNote) await caption(page, 'Offset & pay.', o.offsetNote, 6000);
  await btn(page, /Next · File/).click();
  await btn(page, /Save on the portal|File through AuditGlide/).waitFor({ timeout: 150_000 });
  if (await btn(page, /^File through AuditGlide/).isVisible().catch(() => false)) { await btn(page, /^File through AuditGlide/).click(); await sleep(2500); }
}

/** Save → pay → breakup → code → file, with the stub portal answering. */
export async function portalRun(page: Page, arn: string, o: { payNote?: string } = {}): Promise<void> {
  await caption(page, 'Save on the portal.', 'Step 1 done: saved, reference checked.', 1200);
  await btn(page, /Save on the portal/).click(); await btn(page, /Pay and settle/).waitFor({ timeout: 150_000 }); await sleep(1500);
  await caption(page, 'Pay and settle the liability.', o.payNote ?? 'The portal\'s liability agrees with ours; credit and cash are set off. Step 2 done.', 1200);
  await btn(page, /Pay and settle/).click(); await btn(page, /Confirm the breakup/).waitFor({ timeout: 150_000 }); await sleep(1500);
  await caption(page, 'Confirm the liability breakup.', 'Step 3 done; the final summary is read back.', 1200);
  await btn(page, /Confirm the breakup/).click(); await btn(page, /Send the code/).waitFor({ timeout: 150_000 }); await sleep(1500);
  await caption(page, 'Send the code, enter it, file.', `ARN ${arn}.`, 1200);
  await btn(page, /Send the code/).click();
  await page.getByLabel('Filing code').waitFor({ timeout: 90_000 }); await sleep(1200);
  await page.getByLabel('Filing code').fill('123456'); await sleep(800);
  await btn(page, /^File$/).click();
  await page.getByText(new RegExp(arn)).first().waitFor({ timeout: 150_000 }); await sleep(2000);
}

export async function filedSummary(page: Page, c: Creds, note: string): Promise<void> {
  await openCase(page, c, /Carried forward|What closed with this filing/); await sleep(1500);
  await caption(page, 'The filed summary.', note, 8000);
}

/** ITC Position helpers. */
export const row = (page: Page, docNo: string) => page.locator('tr', { hasText: docNo }).first();
/** Waits for the position to settle after an action: the API answered and the page re-rendered. */
export async function settle(page: Page, ms = 1500): Promise<void> {
  await page.waitForLoadState('networkidle', { timeout: 60_000 }).catch(() => undefined);
  await sleep(ms);
}
/** Ticks the row and makes sure the decision toolbar is up; a re-render can clear a tick made during a save. */
export async function pick(page: Page, docNo: string): Promise<void> {
  for (let i = 0; i < 4; i++) {
    const cb = row(page, docNo).locator('input[type=checkbox]').first();
    if (!(await cb.isChecked().catch(() => false))) await cb.check().catch(() => undefined);
    await sleep(600);
    if (await page.getByLabel('Reason').isVisible().catch(() => false)) return;
    await settle(page, 800);
  }
}
export async function openPosition(page: Page, base: string, clientId: string, period: string, waitFor: RegExp = /Table 4 as it will go into GSTR-3B/, c?: Creds): Promise<void> {
  const url = `${base}/itc-position?client=${clientId}&period=${period}`;
  await page.goto(url);
  if (c) await ensureSignedIn(page, c, url);
  await page.getByText(waitFor).first().waitFor({ timeout: 150_000 }); await sleep(1500);
}
