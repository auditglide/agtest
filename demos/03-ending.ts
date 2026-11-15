/** Demo 3, closing clip: November filed, what carries forward, and the reclaim ledger closing at ₹0. */
import { open, login, openCase, creds, caption, clearCaption, sleep, BASE } from './lib.js';
import { openPosition } from './flow.js';
const all = creds() as Record<string, ReturnType<typeof creds>[string]>;
const c = all['3']!, cNov = all['3nov']!;
const { page, finish } = await open('03-ending');
await login(page, c);
await caption(page, 'November is filed. Reopen its case.', 'The filed summary: ARN, how the liability was paid, and what carries into December.', 1500);
await openCase(page, cNov, /Carried forward|What closed with this filing/); await sleep(1500);
await caption(page, 'What carries into December.', 'Nothing is held back any more: the April invoice was reversed in October, paid, and taken back once in November.', 9000);
await caption(page, 'November\'s ITC Position, as filed.', 'Reclaim ledger: ₹9,000 opening, ₹0 closing. 4(D)(1) ₹9,000 disclosed. No repeat reclaim is on offer for December.', 1500);
await openPosition(page, BASE, c.clientId, '112026', undefined, c);
await caption(page, 'November, closed.', 'Reclaim ledger ₹0 closing. HP/0412: taken back a past reversal, ₹9,000, once.', 9000);
const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf('RECLAIM LEDGER'); console.log('TEXT', b.slice(i, i + 100));
await clearCaption(page);
await finish();
