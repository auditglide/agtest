/** Demo 3, closing clip: December's opening position after October's reversal and November's reclaim were filed. */
import { open, login, creds, caption, clearCaption, sleep, BASE } from './lib.js';
import { openPosition } from './flow.js';
const c = creds()['3']!;
const { page, finish } = await open('03-december');
await login(page, c);
await caption(page, 'December\'s opening position.', 'Reclaim ledger opening ₹0. HP/0412 has no row: reversed, paid, taken back once. No repeat reclaim is offered.', 1500);
await openPosition(page, BASE, c.clientId, '122026', undefined, c);
await caption(page, 'December.', 'Reclaim ledger ₹0 opening, ₹0 closing. Only December\'s own invoices to decide.', 9000);
const b = (await page.locator('body').innerText()).replace(/\s+/g, ' '); const i = b.indexOf('RECLAIM LEDGER'); console.log('TEXT', b.slice(i, i + 120));
await sleep(500);
await clearCaption(page);
await finish();
