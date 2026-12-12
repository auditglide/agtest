/**
 * Screen-guide capture for the CA guides: a browser with no video and no caption card, a sharp screenshot of
 * each screen, and the position of every numbered box measured from the live page. The boxes are drawn when
 * the PDF is rendered (guide-render.ts), not burnt into the picture, so the words can be corrected without
 * capturing again.
 */
import { chromium, type Locator, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dismissBanner, sleep } from './lib.js';

/** One numbered box: what it points at, and the line under the picture that explains it. */
export interface Mark {
  at: Locator;
  text: string;
  /** Draw round the nearest ancestor matching this selector rather than the element itself. */
  closest?: string;
  /** Climb to the first ancestor at least this wide (CSS px): a whole row from the words in it. */
  wide?: number;
  /** Also take in this element: one box round two controls. */
  also?: Locator;
  pad?: number;
}
/** A box beside the picture for what the screen does not show: how a figure is worked out, the checks behind it. */
export interface Note { title: string; lines: string[] }
export interface Shot { part: string; title: string; from?: string; image: string; width: number; height: number; marks: { n: number; x: number; y: number; w: number; h: number }[]; items: string[]; note?: Note }
/** `compact`: no cover and no part pages, one page per screen with its note underneath (a short team brief). */
export interface GuideMeta { file: string; title: string; subtitle: string; sample: string; footer: string; parts: { id: string; title: string; lead: string }[]; compact?: boolean; rules?: GuideRules }
/** A page after the cover listing what blocks and what does not, in columns. */
export interface GuideRules { title: string; lead: string; columns: { heading: string; tone: 'block' | 'warn' | 'none'; lines: string[] }[] }

export const CARD = '[class*="rounded-xl"],[class*="rounded-2xl"]';
export const BANNER = '[class*="rounded-lg"],[class*="rounded-xl"]';
const NAV_W = 256;

export async function openGuide(outDir: string, meta: GuideMeta) {
  mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'en-IN', timezoneId: 'Asia/Kolkata' });
  await context.addInitScript(() => {
    try {
      const ist = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
      sessionStorage.setItem('attendance_checkin_shown', `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}-${String(ist.getUTCDate()).padStart(2, '0')}`);
    } catch { /* fine */ }
    // Toasts come and go; a guide picture should show the screen, not the last message.
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.textContent = 'li[data-swipe-direction]{display:none!important}';
      document.head.appendChild(s);
    });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const shots: Shot[] = [];
  let n = 0;

  const missed: string[] = [];
  const rectOf = async (m: { at: Locator; closest?: string; wide?: number }) => m.at.first().evaluate((el, o) => {
    let t: Element = el;
    if (o.closest) t = el.closest(o.closest) ?? el;
    if (o.wide) { let p: Element | null = el; while (p && p.getBoundingClientRect().width < o.wide) p = p.parentElement; t = p ?? el; }
    const b = t.getBoundingClientRect();
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }, { closest: m.closest ?? null, wide: m.wide ?? null }, { timeout: 4000 });

  /**
   * One guide page. `scrollTo` brings that element to `top` px below the window's top (under the app's fixed
   * header); without it the page is at its top. `full` keeps the left menu in the picture.
   */
  /** `from` says how this page was reached: the click, and the page it was on. Every page has one. */
  /** `area` crops the picture to that element, or to the box round several (plus `areaPad` px), instead of the whole window. */
  async function cap(o: { part: string; title: string; from: string; marks: Mark[]; note?: Note; area?: Locator | Locator[]; areaPad?: number; scrollTo?: Locator; top?: number; full?: boolean; settle?: number }): Promise<void> {
    await dismissBanner(page);
    if (o.scrollTo) await o.scrollTo.first().evaluate((el, top) => window.scrollBy(0, el.getBoundingClientRect().top - top), o.top ?? 104);
    else await page.evaluate(() => window.scrollTo(0, 0));
    await sleep(o.settle ?? 900);
    let clip = o.full ? { x: 0, y: 0, width: 1440, height: 900 } : { x: NAV_W, y: 0, width: 1440 - NAV_W, height: 900 };
    if (o.area) {
      const boxes = (await Promise.all((Array.isArray(o.area) ? o.area : [o.area]).map((l) => l.first().boundingBox()))).filter((x) => x !== null);
      const b = boxes.length ? boxes.reduce((u, x) => {
        const x0 = Math.min(u.x, x.x), y0 = Math.min(u.y, x.y);
        return { x: x0, y: y0, width: Math.max(u.x + u.width, x.x + x.width) - x0, height: Math.max(u.y + u.height, x.y + x.height) - y0 };
      }) : null;
      if (b) {
        const p = o.areaPad ?? 10, x = Math.max(0, Math.floor(b.x - p)), y = Math.max(0, Math.floor(b.y - p));
        clip = { x, y, width: Math.min(1440 - x, Math.ceil(b.width + 2 * p)), height: Math.min(900 - y, Math.ceil(b.height + 2 * p)) };
      }
    }
    const marks: Shot['marks'] = [];
    const items: string[] = [];
    // A box that cannot be found or falls off the picture is reported, not fatal: one run lists every miss.
    for (const m of o.marks) {
      try {
        const a = await rectOf(m);
        const b = m.also ? await rectOf({ at: m.also, closest: m.closest, wide: m.wide }) : a;
        const pad = m.pad ?? 5;
        const x0 = Math.min(a.x, b.x) - pad, y0 = Math.min(a.y, b.y) - pad;
        const x1 = Math.max(a.x + a.w, b.x + b.w) + pad, y1 = Math.max(a.y + a.h, b.y + b.h) + pad;
        const x = Math.max(2, x0 - clip.x), y = Math.max(2, y0 - clip.y);
        const w = Math.min(clip.width - 2, x1 - clip.x) - x, h = Math.min(clip.height - 2, y1 - clip.y) - y;
        if (w < 8 || h < 8) throw new Error('off the picture');
        marks.push({ n: marks.length + 1, x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) });
        items.push(m.text);
      } catch (e) {
        const why = e instanceof Error ? e.message.split('\n')[0] : String(e);
        missed.push(`"${o.title}" · ${m.text} · ${why}`);
        console.log('MISSED', o.title, '·', m.text.slice(0, 50), '·', why.slice(0, 80));
      }
    }
    const image = `${String(++n).padStart(2, '0')}.jpg`;
    await page.screenshot({ path: `${outDir}/${image}`, clip, type: 'jpeg', quality: 88 });
    shots.push({ part: o.part, title: o.title, from: o.from, image, width: clip.width, height: clip.height, marks, items, ...(o.note ? { note: o.note } : {}) });
    writeFileSync(`${outDir}/manifest.json`, JSON.stringify({ meta, shots }, null, 2));
    console.log('captured', image, o.part, o.title);
  }

  const finish = async () => { await browser.close(); console.log(`MISSED TOTAL ${missed.length}`); };
  return { page, cap, finish };
}

export const btnOf = (page: Page, name: RegExp | string) => page.getByRole('button', { name }).first();
