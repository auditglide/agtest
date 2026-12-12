/**
 * Renders a captured screen guide (manifest.json + pictures) to an A4-landscape PDF: a cover with the parts, a
 * divider page per part, then one page per screen with numbered red boxes drawn over the picture and the same
 * numbers explained underneath.
 * Usage: tsx demos/guide-render.ts <capture dir> <output pdf>
 */
import { chromium } from '@playwright/test';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { GuideMeta, Shot } from './guide-lib.js';

const [dir, outPdf] = process.argv.slice(2) as [string, string];
const { meta, shots } = JSON.parse(readFileSync(path.join(dir, 'manifest.json'), 'utf8')) as { meta: GuideMeta; shots: Shot[] };
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Pages follow the parts' order; within a part, the order they were captured in.
const ordered = meta.parts.flatMap((p) => shots.filter((s) => s.part === p.id));

const cover = `<section class="page cover">
  <div class="cover-in">
    <h1>${esc(meta.title)}</h1>
    <p class="sub">${esc(meta.subtitle)}</p>
    <p class="sample">${esc(meta.sample)}</p>
    <table class="toc">${meta.parts.map((p) => `<tr><td class="pid">Part ${p.id}</td><td>${esc(p.title)}</td></tr>`).join('')}</table>
  </div>
</section>`;

const rules = meta.rules ? `<section class="page rules">
  <div class="rules-in">
    <h2>${esc(meta.rules.title)}</h2>
    <p class="lead">${esc(meta.rules.lead)}</p>
    <div class="rcols">${meta.rules.columns.map((c) => `<div class="rcol ${c.tone}"><h4>${esc(c.heading)}</h4><ul>${c.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>`).join('')}</div>
  </div>
  <footer>${esc(meta.footer)}</footer>
</section>` : '';

const divider = (p: GuideMeta['parts'][number]) => `<section class="page divider">
  <div class="div-in"><p class="pid">Part ${p.id}</p><h2>${esc(p.title)}</h2><p class="lead">${esc(p.lead)}</p></div>
</section>`;

const step = (s: Shot) => {
  const boxes = s.marks.map((m) => `<div class="box${m.h / s.height < 0.055 ? ' thin' : ''}" style="left:${(m.x / s.width) * 100}%;top:${(m.y / s.height) * 100}%;width:${(m.w / s.width) * 100}%;height:${(m.h / s.height) * 100}%"><span class="n">${m.n}</span></div>`).join('');
  const items = s.items.map((t, i) => `<li><span class="n">${i + 1}</span><span>${esc(t)}</span></li>`).join('');
  return `<section class="page step">
  <div class="head"><span class="tag">Part ${s.part}</span><h3>${esc(s.title)}</h3></div>
  ${s.from ? `<p class="from"><b>How you got here:</b> ${esc(s.from)}</p>` : ''}
  <div class="shot" style="aspect-ratio:${s.width}/${s.height}"><img src="${s.image}">${boxes}</div>
  <ol class="items ${s.items.length > 4 ? 'two' : ''}">${items}</ol>
  <footer>${esc(meta.footer)}</footer>
</section>`;
};

// Compact: one page per screen. A tall picture has its numbered points beside it, a wide one has them
// underneath; the note follows. The page flows, so a long list pushes the note down rather than under it.
const compactStep = (s: Shot, i: number) => {
  const boxes = s.marks.map((m) => `<div class="box${m.h / s.height < 0.055 ? ' thin' : ''}" style="left:${(m.x / s.width) * 100}%;top:${(m.y / s.height) * 100}%;width:${(m.w / s.width) * 100}%;height:${(m.h / s.height) * 100}%"><span class="n">${m.n}</span></div>`).join('');
  const items = s.items.map((t, k) => `<li><span class="n">${k + 1}</span><span>${esc(t)}</span></li>`).join('');
  const wide = s.width / s.height > 1.9;
  const k = wide ? Math.min(273 / s.width, 86 / s.height) : Math.min(182 / s.width, 120 / s.height);
  const note = s.note ? `<div class="cnote"><h4>${esc(s.note.title)}</h4><ul>${s.note.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul></div>` : '';
  return `<section class="page compact">
  <p class="ctop">${esc(meta.title)} · ${i + 1} of ${ordered.length}</p>
  <h3>${esc(s.title)}</h3>
  ${s.from ? `<p class="cfrom"><b>How you got here:</b> ${esc(s.from)}</p>` : ''}
  <div class="crow${wide ? ' wide' : ''}">
    <div class="cshot" style="width:${s.width * k}mm;height:${s.height * k}mm"><img src="${s.image}">${boxes}</div>
    <ol class="citems">${items}</ol>
  </div>
  ${note}
  <footer>${esc(meta.footer)}</footer>
</section>`;
};

let body = '';
if (meta.compact) body = ordered.map(compactStep).join('');
else {
  body = cover + rules;
  for (const p of meta.parts) {
    body += divider(p);
    for (const s of ordered.filter((x) => x.part === p.id)) body += step(s);
  }
}

const html = `<!doctype html><html><head><meta charset="utf-8"><title>${esc(meta.title)}</title><style>
@page { size: A4 landscape; margin: 0; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; color: #1e293b; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
.page { width: 297mm; height: 210mm; position: relative; overflow: hidden; page-break-after: always; break-after: page; background: #fff; }
.cover-in { position: absolute; left: 30mm; top: 62mm; right: 30mm; }
.cover h1 { font-size: 30pt; margin: 0 0 4mm; letter-spacing: -0.3pt; }
.cover .sub { font-size: 13pt; color: #64748b; margin: 0 0 6mm; }
.cover .sample { font-size: 11pt; color: #334155; margin: 0 0 9mm; max-width: 220mm; line-height: 1.5; }
.toc { border-collapse: collapse; font-size: 12pt; }
.toc td { padding: 1.6mm 0; }
.toc .pid { color: #4f46e5; font-weight: 700; width: 24mm; }
.divider { background: #f5f3ff; }
.rules-in { position: absolute; left: 14mm; right: 14mm; top: 12mm; }
.rules h2 { font-size: 20pt; margin: 0 0 2mm; }
.rules .lead { font-size: 10.5pt; color: #475569; margin: 0 0 6mm; }
.rcols { display: grid; grid-template-columns: 1.05fr 1.05fr 0.7fr; gap: 6mm; align-items: start; }
.rcol { border-radius: 2mm; padding: 3.5mm 4.5mm; border: 0.3mm solid #e2e8f0; }
.rcol h4 { margin: 0 0 2.5mm; font-size: 12pt; }
.rcol ul { margin: 0; padding-left: 4.5mm; font-size: 9.6pt; line-height: 1.42; color: #1e293b; }
.rcol li { margin: 0 0 1.6mm; }
.rcol.block { background: #fff1f2; border-color: #fecdd3; } .rcol.block h4 { color: #be123c; }
.rcol.warn { background: #fffbeb; border-color: #fde68a; } .rcol.warn h4 { color: #b45309; }
.rcol.none { background: #f8fafc; } .rcol.none h4 { color: #475569; }
.div-in { position: absolute; left: 30mm; top: 88mm; right: 30mm; }
.divider .pid { color: #4f46e5; font-weight: 700; font-size: 13pt; margin: 0 0 2mm; }
.divider h2 { font-size: 30pt; margin: 0 0 5mm; letter-spacing: -0.3pt; }
.divider .lead { font-size: 13pt; color: #475569; margin: 0; max-width: 230mm; line-height: 1.45; }
.step .head { position: absolute; left: 12mm; top: 9mm; display: flex; align-items: center; gap: 3mm; }
.tag { background: #4f46e5; color: #fff; font-weight: 700; font-size: 9.5pt; padding: 1mm 2.4mm; border-radius: 1.5mm; }
.step h3 { margin: 0; font-size: 17pt; }
.from { position: absolute; left: 12mm; right: 12mm; top: 17.2mm; margin: 0; font-size: 9.5pt; color: #475569; }
.from b { color: #4f46e5; font-weight: 600; }
.shot { position: absolute; left: 50%; transform: translateX(-50%); top: 24mm; height: 125mm; border: 0.3mm solid #cbd5e1; border-radius: 2mm; overflow: visible; background: #fff; }
.shot img { width: 100%; height: 100%; display: block; border-radius: 2mm; }
.box { position: absolute; border: 0.75mm solid #e11d48; border-radius: 1.6mm; }
.box .n, .items .n { display: inline-flex; align-items: center; justify-content: center; width: 5.4mm; height: 5.4mm; border-radius: 50%; background: #e11d48; color: #fff; font-weight: 700; font-size: 8.5pt; flex: 0 0 auto; }
.box .n { position: absolute; left: -3mm; top: -3mm; box-shadow: 0 0 0 0.4mm #fff; }
.box.thin .n { left: -7mm; top: 50%; transform: translateY(-50%); }
.items { position: absolute; left: 14mm; right: 14mm; top: 153mm; margin: 0; padding: 0; list-style: none; font-size: 10pt; line-height: 1.38; color: #334155; }
.items.two { column-count: 2; column-gap: 10mm; }
.items li { display: flex; gap: 2.4mm; align-items: flex-start; margin: 0 0 2mm; break-inside: avoid; }
footer { position: absolute; left: 12mm; bottom: 6mm; font-size: 7.5pt; color: #94a3b8; }
.compact { padding: 6mm 12mm 14mm; }
.compact .ctop { margin: 0; font-size: 8.5pt; color: #4f46e5; font-weight: 600; }
.compact h3 { margin: 1mm 0 0; font-size: 16pt; }
.cfrom { margin: 1.2mm 0 4mm; font-size: 9pt; color: #475569; }
.cfrom b { color: #4f46e5; font-weight: 600; }
.crow { display: flex; gap: 8mm; align-items: flex-start; }
.crow.wide { flex-direction: column; gap: 4mm; }
.cshot { position: relative; flex: 0 0 auto; border: 0.3mm solid #cbd5e1; border-radius: 2mm; background: #fff; }
.cshot img { width: 100%; height: 100%; display: block; border-radius: 2mm; }
.citems { flex: 1; margin: 0; padding: 0; list-style: none; font-size: 9.5pt; line-height: 1.36; color: #334155; }
.crow.wide .citems { column-count: 2; column-gap: 10mm; }
.citems li { display: flex; gap: 2.4mm; align-items: flex-start; margin: 0 0 2.4mm; break-inside: avoid; }
.cnote { margin-top: 4mm; background: #f5f3ff; border-radius: 2mm; padding: 3mm 5mm; }
.cnote h4 { margin: 0 0 1.6mm; font-size: 10.5pt; color: #4338ca; }
.cnote ul { margin: 0; padding-left: 4.5mm; column-count: 2; column-gap: 9mm; font-size: 9pt; line-height: 1.38; color: #1e293b; }
.cnote li { margin: 0 0 1.4mm; break-inside: avoid; }
</style></head><body>${body}</body></html>`;

const htmlPath = path.join(dir, 'guide.html');
writeFileSync(htmlPath, html);
const browser = await chromium.launch({ headless: true });
const page = await browser.newPage();
await page.goto(`file://${htmlPath}`, { waitUntil: 'load' });
await page.pdf({ path: outPdf, width: '297mm', height: '210mm', printBackground: true, preferCSSPageSize: true });
await browser.close();
console.log('pdf', outPdf, `${ordered.length} screens, ${meta.parts.length} parts`);
