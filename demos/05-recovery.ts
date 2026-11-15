/**
 * Demo 5 · Interrupted payment and filing recovery.
 * A valid return; the portal does not answer the payment; a person verifies; an expired code; a filing answered
 * without an ARN; the ARN recorded from the portal.
 */
import { open, login, openCase, creds, caption, clearCaption, sleep, portal, snap, BASE } from './lib.js';
import { btn as B, confirmUpstream, throughSteps, filedSummary } from './flow.js';
const c = creds()['5']!;
portal({ offset: 'ok', file: 'ok', otp: 'ok', liabilityOther: null, arn: 'AA271026000005X' });
const { page, finish } = await open('05-interrupted-payment-recovery');
const btn = (n: RegExp | string) => B(page, n);
const fail = async (e: unknown) => { console.error(e); try { await snap(page, '05-failed'); await finish(); } catch { /* nothing */ } process.exit(1); };
process.on('uncaughtException', fail); process.on('unhandledRejection', fail);
const dumpText = async (from: string, len = 900) => { const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf(from); console.log('TEXT', b.slice(i >= 0 ? i : 0, (i >= 0 ? i : 0) + len)); };
void BASE;

await caption(page, 'Sign in as the firm\'s partner.', 'The dashboard opens.', 1200);
await login(page, c);
await caption(page, 'Open Nilgiri Traders\' GSTR-3B case for October 2026.', 'A valid return: IGST ₹36,000 payable, ₹18,000 credit, ₹20,000 in the cash ledger.', 1500);
await openCase(page, c);
await confirmUpstream(page, { rcmNote: 'No reverse-charge purchases: zeros.' });
await throughSteps(page, { offsetNote: '₹18,000 through credit, ₹18,000 to cash. No shortfall.' });
await caption(page, 'Save on the portal.', 'Step 1 done.', 1200);
await btn(/Save on the portal/).click(); await btn(/Pay and settle/).waitFor({ timeout: 150_000 }); await sleep(1500);

await caption(page, 'Simulate: the portal does not answer the payment call (a timeout).', 'An error says the payment was not answered. The verification controls appear at once: nothing is sent again until a person says what the portal shows.', 2500);
portal({ offset: 'unanswered' });
await btn(/Pay and settle/).click();
await page.getByRole('region', { name: 'Payment not answered' }).waitFor({ timeout: 150_000 }); await sleep(1500);
await dumpText('Payment not answered', 700);
await caption(page, 'What the screen says.', 'Did money move? Unknown. The Pay button is gone; a Reset is refused. The question is asked instead.', 8000);
await caption(page, 'Leave the case and come back.', 'The run resumes exactly here: the same question, no second payment.', 1500);
await openCase(page, c);
await btn(/Start filing/).click();
await btn(/5 File/).waitFor({ timeout: 150_000 }); await btn(/5 File/).click();
await page.getByRole('region', { name: 'Payment not answered' }).waitFor({ timeout: 150_000 }); await sleep(1500);
await caption(page, 'Check the portal (simulated): the liability shows as settled. Record it.', 'The run moves to the breakup. The offset was not sent twice.', 2500);
portal({ offset: 'ok' });
await page.getByLabel('What the portal shows').fill('Portal shows the October liability settled; cash ledger debited ₹18,000.'); await sleep(800);
await btn('Liability settled').click();
await btn(/Confirm the breakup/).waitFor({ timeout: 150_000 }); await sleep(2000);
await caption(page, 'Step 2 is ticked; the run resumes at the breakup. Confirm it.', 'The post-payment summary is read first, then the breakup confirmed. Nothing is paid a second time. Step 3 done.', 2000);
await btn(/Confirm the breakup/).click(); await btn(/Send the code/).waitFor({ timeout: 150_000 }); await sleep(1500);

await caption(page, 'Send the code. Simulate an expired code: the portal refuses it.', 'The filing is refused; the run waits for another code. Nothing is marked filed.', 2500);
await btn(/Send the code/).click();
await page.getByLabel('Filing code').waitFor({ timeout: 90_000 }); await sleep(1200);
portal({ file: 'refused' });
await page.getByLabel('Filing code').fill('111111'); await sleep(600);
await btn(/^File$/).click(); await sleep(5000);
await dumpText('Four steps on the portal', 700);
await caption(page, 'Send a fresh code and file. Simulate the portal answering success WITHOUT an ARN.', 'Not announced as filed. The screen asks for the ARN the portal shows before anything is recorded.', 2500);
portal({ file: 'no_arn' });
if (await btn(/Send the code/).isVisible().catch(() => false)) { await btn(/Send the code/).click(); await page.getByLabel('Filing code').waitFor({ timeout: 90_000 }); await sleep(1000); }
await page.getByLabel('Filing code').fill('123456'); await sleep(600);
await btn(/^File$/).click();
await page.getByLabel('ARN from the portal').waitFor({ timeout: 150_000 }); await sleep(1500);
await dumpText('Four steps on the portal', 900);
await caption(page, 'What the screen says.', 'A success body with no acknowledgement number is not a filing. "Record as filed" needs the ARN the portal shows.', 8000);
await caption(page, 'Read the ARN off the portal and record it.', 'Filed, with the ARN. The case moves on.', 1500);
await page.getByLabel('ARN from the portal').fill('AA271026000005X'); await sleep(800);
await btn('Record as filed').click();
await page.getByText(/AA271026000005X/).first().waitFor({ timeout: 150_000 }); await sleep(2000);
await caption(page, 'Filed.', 'No duplicate payment, no unsafe reset, resumed from the right stage each time.', 5000);
await filedSummary(page, c, 'ARN AA271026000005X. Liability ₹36,000: ₹18,000 credit, ₹18,000 cash. What carries into November.');
await clearCaption(page);
await finish();
