/**
 * Screen-guide capture for the CA guides: a sharp screenshot of each screen, and the position of every numbered
 * box measured from the live page. The boxes are drawn when the PDF is rendered (guide-render.ts), not burnt into
 * the picture, so the words can be corrected without capturing again.
 *
 * VIDEO, FROM THE SAME RUN (13 Dec 2026). With GUIDE_VIDEO set to an .mp4 path, the run is also recorded. After
 * each screenshot (taken clean), the screen's title is spoken, then each numbered point in turn: the element is
 * boxed in red as in the PDF, the caption card shows the words, and the Mac's voice reads them (`say`, voice
 * GUIDE_VOICE, Rishi by default). The run waits for each clip, so voice and screen stay together; at the end the
 * clips are laid on the recording at the moments they were spoken (ffmpeg). One run, one PDF, one video, the
 * same words in both.
 */
import { chromium, type Locator, type Page } from '@playwright/test';
import { mkdirSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { dismissBanner, sleep, caption, clearCaption, highlight } from './lib.js';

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
  const video = process.env.GUIDE_VIDEO ?? '';
  const videoDir = path.join(outDir, 'video');
  if (video) { rmSync(videoDir, { recursive: true, force: true }); mkdirSync(videoDir, { recursive: true }); }
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, locale: 'en-IN', timezoneId: 'Asia/Kolkata',
    ...(video ? { recordVideo: { dir: videoDir, size: { width: 1440, height: 900 } } } : {}),
  });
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
  const t0 = Date.now();   // the recording starts with the page
  const clips: { file: string; at: number }[] = [];
  const voice = process.env.GUIDE_VOICE ?? 'Rishi';
  /** Read aloud, and wait until it has been said. Words written for the eye are made easier on the ear. */
  const speak = async (words: string): Promise<void> => {
    if (!video) return;
    const said = words
      .replace(/\s*\(previous page\)/g, '').replace(/·/g, ',').replace(/"/g, '')
      .replace(/(\d)\.(\d)\(([a-e])\)/g, '$1.$2 $3').replace(/\bvs\b/g, 'versus').replace(/\bITC\b/g, 'I T C').replace(/\bIMS\b/g, 'I M S');
    const file = path.join(videoDir, `say-${String(clips.length).padStart(3, '0')}.aiff`);
    execFileSync('say', ['-v', voice, '-r', '178', '-o', file, said]);
    const secs = Number(/estimated duration: ([\d.]+)/.exec(execFileSync('afinfo', [file]).toString())?.[1] ?? '3');
    clips.push({ file, at: Date.now() - t0 });
    await sleep(Math.round(secs * 1000) + 450);
  };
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

    // The video's turn: the title, then each point boxed and read aloud. After the screenshot, so the PDF stays clean.
    if (video) {
      await caption(page, o.title, '', 0, [meta.parts.find((x) => x.id === o.part)?.title ?? '', '']);
      await speak(o.title + '.');
      for (const m of o.marks) {
        try { await highlight(page, { at: m.at, also: m.also, closest: m.closest, wide: m.wide }); } catch { continue; }
        await caption(page, o.title, m.text, 0, [meta.parts.find((x) => x.id === o.part)?.title ?? '', '']);
        await speak(m.text);
      }
      await clearCaption(page);
    }
  }
  /** A spoken line between screens, with the caption card, for a step the pictures do not show. */
  const narrate = async (words: string): Promise<void> => {
    if (!video) return;
    await caption(page, words, '', 0, ['', '']);
    await speak(words);
    await clearCaption(page);
  };

  const finish = async () => {
    await sleep(video ? 2000 : 0);
    await context.close();
    await browser.close();
    console.log(`MISSED TOTAL ${missed.length}`);
    if (!video) return;
    // Lay each clip on the recording at the moment it was spoken, and make the MP4.
    const webm = readdirSync(videoDir).find((f) => f.endsWith('.webm'));
    if (!webm) { console.log('NO VIDEO RECORDED'); return; }
    const args = ['-y', '-loglevel', 'error', '-i', path.join(videoDir, webm)];
    for (const c of clips) args.push('-i', c.file);
    const delays = clips.map((c, i) => `[${i + 1}:a]adelay=${c.at}|${c.at}[a${i}]`).join(';');
    const mix = clips.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${clips.length}:normalize=0:dropout_transition=0[aout]`;
    mkdirSync(path.dirname(video), { recursive: true });
    args.push('-filter_complex', `${delays};${mix}`, '-map', '0:v', '-map', '[aout]', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', video);
    execFileSync('ffmpeg', args, { stdio: 'inherit', maxBuffer: 1 << 26 });
    console.log('video', video);
  };
  return { page, cap, narrate, finish };
}

export const btnOf = (page: Page, name: RegExp | string) => page.getByRole('button', { name }).first();
