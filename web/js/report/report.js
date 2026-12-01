// PDF-звіт українською (бібліотека jsPDF, шрифт DejaVu Sans — з кирилицею, лежать у web/lib).
// Що є у звіті (як у Python-версії):
//   1. Назва обстеження, дата, примітки
//   2. ЗАСТЕРЕЖЕННЯ: звіт не є висновком про технічний стан будівлі
//   3. Підсумок (скільки знімків, знахідок, рішень людини)
//   4. Схема фасаду з секторами
//   5. Таблиця за секторами A1–C3
//   6. Картки ПІДТВЕРДЖЕНИХ знахідок
//   7. Знахідки, які ще не перевірені
//   8. ВІДХИЛЕНІ знахідки — окремо
//   9. Список знімків
// На кожній сторінці — нижній колонтитул із номером сторінки.

import { CONFIRMED, PENDING, REJECTED, cropFinding, renderAnnotated } from '../ai/analysis.js';
import { bySector, sectorLevel } from '../ai/stats.js';
import { SECTOR_NAMES } from '../config.js';
import { getSurvey, listImages, logTiming, saveReport } from '../store/db.js';

const CONF_NOTE = 'впевненість моделі, не оцінка небезпеки';
const DISCLAIMER =
  'Важливо. Цей звіт створено навчальною програмою ReBuildDrone під час обстеження макета. ' +
  'Він не є висновком про технічний стан будівлі і не замінює обстеження кваліфікованим фахівцем. ' +
  'Знахідки — це місця, які AI-модель (або програмна заглушка) вважає схожими на тріщини; число ' +
  `«впевненість» — це ${CONF_NOTE}. Кожну знахідку переглянула або має переглянути людина.`;

// Сторінка A4 у міліметрах
const PAGE_W = 210, PAGE_H = 297, ML = 18, MR = 18, MT = 16, MB = 20;
const CONTENT_W = PAGE_W - ML - MR;

// ---------- Завантаження бібліотеки і шрифтів (один раз) ----------
let libPromise = null;
function loadJsPdf() {
  if (!libPromise) {
    libPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'lib/jspdf/jspdf.umd.min.js';
      s.onload = () => resolve(window.jspdf.jsPDF);
      s.onerror = () => reject(new Error('Не знайдено файл web/lib/jspdf/jspdf.umd.min.js'));
      document.head.appendChild(s);
    });
  }
  return libPromise;
}

const fontCache = {};
async function fontBase64(file) {
  if (!fontCache[file]) {
    const buf = await (await fetch(`lib/fonts/${file}`)).arrayBuffer();
    let bin = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    fontCache[file] = btoa(bin);
  }
  return fontCache[file];
}

// ---------- Маленький «верстальник» сторінок ----------
class Writer {
  constructor(doc) {
    this.doc = doc;
    this.y = MT;
  }

  font(size, bold = false, color = '#111111') {
    this.doc.setFont('DejaVu', bold ? 'bold' : 'normal');
    this.doc.setFontSize(size);
    this.doc.setTextColor(color);
  }

  // Якщо не вміщається h мм — нова сторінка
  need(h) {
    if (this.y + h > PAGE_H - MB) {
      this.doc.addPage();
      this.y = MT;
      return true;
    }
    return false;
  }

  lineH(size) {
    return size * 0.3528 * 1.35;   // пункти → мм, з міжрядковим інтервалом
  }

  // Абзац з переносом рядків
  text(str, { size = 10, bold = false, color = '#111111', width = CONTENT_W, x = ML, gap = 1.5 } = {}) {
    this.font(size, bold, color);
    const lines = this.doc.splitTextToSize(String(str), width);
    const lh = this.lineH(size);
    for (const line of lines) {
      this.need(lh);
      this.doc.text(line, x, this.y + lh * 0.8);
      this.y += lh;
    }
    this.y += gap;
  }

  h2(str) {
    this.need(14);
    this.y += 3;
    this.text(str, { size: 14, bold: true, gap: 2 });
  }

  // Таблиця. cols: [{title, w (мм), align}], rows: масиви клітинок.
  // Клітинка — текст або {text, fill, image: {data, w, h}}. Заголовок повторюється на новій сторінці.
  table(cols, rows, { size = 8.5, header = true } = {}) {
    const pad = 1.5;
    const lh = this.lineH(size);
    const drawRow = (cells, isHeader) => {
      this.font(size, isHeader);
      const prepared = cells.map((c, i) => {
        const cell = typeof c === 'object' && c !== null ? c : { text: c };
        const lines = cell.text !== undefined && cell.text !== null
          ? this.doc.splitTextToSize(String(cell.text), cols[i].w - 2 * pad) : [];
        const h = Math.max(lines.length * lh, cell.image ? cell.image.h : 0) + 2 * pad;
        return { ...cell, lines, h };
      });
      const rowH = Math.max(...prepared.map((c) => c.h), lh + 2 * pad);
      if (this.need(rowH) && header && !isHeader) drawRow(cols.map((c) => c.title), true);
      let x = ML;
      prepared.forEach((c, i) => {
        const w = cols[i].w;
        const fill = isHeader ? '#E8EEF5' : c.fill;
        if (fill) { this.doc.setFillColor(fill); this.doc.rect(x, this.y, w, rowH, 'F'); }
        this.doc.setDrawColor('#BBBBBB');
        this.doc.setLineWidth(0.15);
        this.doc.rect(x, this.y, w, rowH);
        if (c.image) this.doc.addImage(c.image.data, 'JPEG', x + pad, this.y + pad, c.image.w, c.image.h);
        this.font(size, isHeader);
        c.lines.forEach((line, k) => {
          const ty = this.y + pad + lh * (k + 0.8);
          if (cols[i].align === 'center') this.doc.text(line, x + w / 2, ty, { align: 'center' });
          else this.doc.text(line, x + pad, ty);
        });
        x += w;
      });
      this.y += rowH;
    };
    if (header) drawRow(cols.map((c) => c.title), true);
    for (const r of rows) drawRow(r, false);
    this.y += 2;
  }
}

// ---------- Допоміжне ----------
const fmtTime = (iso) => (iso ? new Date(iso).toLocaleString('uk-UA') : '—');
const sign = (v) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(1);
function droneText(img) {
  const d = img.drone;
  return d ? `крен ${sign(d.roll)}°, нахил ${sign(d.pitch)}°, рискання ${d.yaw.toFixed(0)}°` : 'немає';
}

// Фрагмент навколо знахідки як JPEG для PDF, вписаний у maxW × maxH мм
function cropImage(annotated, f, maxW, maxH, pad = 40) {
  const c = cropFinding(annotated, f, pad);
  const k = Math.min(maxW / c.width, maxH / c.height);
  return { data: c.toDataURL('image/jpeg', 0.85), w: c.width * k, h: c.height * k };
}

// ---------- Головна функція ----------
// Створює PDF для обстеження. Повертає {blob, name, ms}.
export async function buildReport(surveyId) {
  const t0 = performance.now();
  const JsPDF = await loadJsPdf();
  const doc = new JsPDF({ unit: 'mm', format: 'a4' });
  doc.addFileToVFS('DejaVuSans.ttf', await fontBase64('DejaVuSans.ttf'));
  doc.addFont('DejaVuSans.ttf', 'DejaVu', 'normal');
  doc.addFileToVFS('DejaVuSans-Bold.ttf', await fontBase64('DejaVuSans-Bold.ttf'));
  doc.addFont('DejaVuSans-Bold.ttf', 'DejaVu', 'bold');

  const survey = await getSurvey(surveyId);
  const items = await listImages(surveyId);
  const sectors = await bySector(surveyId);
  const w = new Writer(doc);

  // 1. Заголовок
  w.text('Звіт обстеження макета', { size: 20, bold: true, gap: 3 });
  w.text(`Обстеження: ${survey.name}`, { size: 10 });
  w.text(`Створено: ${fmtTime(survey.createdAt)} · Звіт сформовано: ${fmtTime(new Date().toISOString())}`, { size: 10 });
  if (survey.notes) w.text(`Примітки: ${survey.notes}`, { size: 10 });
  w.y += 2;

  // 2. Застереження (у червоній рамці)
  w.font(9.5);
  const dl = doc.splitTextToSize(DISCLAIMER, CONTENT_W - 8);
  const dh = dl.length * w.lineH(9.5) + 6;
  w.need(dh);
  doc.setFillColor('#FDF0EF');
  doc.setDrawColor('#C0392B');
  doc.setLineWidth(0.5);
  doc.rect(ML, w.y, CONTENT_W, dh, 'FD');
  w.y += 3;
  w.text(DISCLAIMER, { size: 9.5, color: '#7A1F1F', width: CONTENT_W - 8, x: ML + 4, gap: 0 });
  w.y += 4;

  // 3. Підсумок. Знімки впорядковуємо за сектором (A1…C3, без сектора — в кінці), потім за часом
  const order = (img) => (SECTOR_NAMES.includes(img.sector.name) ? img.sector.name : 'Я');
  const analyzed = items.filter((m) => m.analysis)
    .sort((a, b) => order(a).localeCompare(order(b)) || (a.time < b.time ? -1 : 1));
  const all = analyzed.flatMap((m) => m.analysis.findings.map((f) => ({ m, f })));
  const cnt = (st) => all.filter((x) => x.f.status === st).length;
  const models = [...new Set(analyzed.map((m) => m.analysis.model))].join('; ') || '—';
  w.h2('Підсумок');
  w.table([{ title: '', w: 95 }, { title: '', w: CONTENT_W - 95 }], [
    ['Знімків у обстеженні', items.length],
    ['з них позначено «перезняти» (погана якість)', items.filter((m) => !m.quality.ok).length],
    ['Проаналізовано знімків', analyzed.length],
    ['Усього знахідок', all.length],
    ['Підтверджено людиною', cnt(CONFIRMED)],
    ['Відхилено людиною (хибні спрацювання)', cnt(REJECTED)],
    ['Ще не перевірено', cnt(PENDING)],
    ['Модель', models],
  ], { header: false });
  if (analyzed.some((m) => m.analysis.isStub)) {
    w.text('Увага: частину або всі знімки проаналізовано заглушкою (простий алгоритм пошуку темних ліній, ' +
      'не штучний інтелект). Її «впевненість» умовна.', { size: 9.5, color: '#7A1F1F' });
  }

  // 4. Схема фасаду (A — верхній ряд, C — нижній)
  w.h2('Схема фасаду');
  const cw = 32, ch = 20;
  w.need(3 * ch + 10);
  const x0 = ML + (CONTENT_W - 3 * cw) / 2;
  SECTOR_NAMES.forEach((name, i) => {
    const r = Math.floor(i / 3), c = i % 3;
    const s = sectors[name];
    const x = x0 + c * cw, y = w.y + r * ch;
    doc.setFillColor(s.color);
    doc.setDrawColor('#FFFFFF');
    doc.setLineWidth(0.8);
    doc.rect(x, y, cw, ch, 'FD');
    w.font(10, true);
    doc.text(name, x + cw / 2, y + 7, { align: 'center' });
    w.font(8);
    doc.text(`підтв.: ${s.confirmed}`, x + cw / 2, y + 12, { align: 'center' });
    doc.text(`знімків: ${s.images}`, x + cw / 2, y + 16, { align: 'center' });
  });
  w.y += 3 * ch + 3;
  w.text('Колір: зелений — 0 підтверджених тріщин, жовтий — 1–2, червоний — 3 і більше.', { size: 8, color: '#555555' });

  // 5. Результати за секторами
  w.h2('Результати за секторами');
  const keys = [...SECTOR_NAMES, ...(sectors.none.images ? ['none'] : [])];
  w.table([
    { title: 'Сектор', w: 22 }, { title: 'Знімків', w: 20, align: 'center' },
    { title: 'Підтверджено', w: 28, align: 'center' }, { title: 'Відхилено', w: 24, align: 'center' },
    { title: 'Не перевірено', w: 30, align: 'center' }, { title: 'Рівень', w: CONTENT_W - 124 },
  ], keys.map((k) => {
    const s = sectors[k];
    return [k === 'none' ? 'без сектора' : k, s.images, s.confirmed, s.rejected, s.pending,
      k === 'none' ? '—' : { text: sectorLevel(s.confirmed), fill: s.color }];
  }));

  // Розмічені знімки (для фрагментів) — малюємо кожен лише раз
  const cache = new Map();
  const annotated = async (img) => {
    if (!cache.has(img.id)) cache.set(img.id, await renderAnnotated(img));
    return cache.get(img.id);
  };

  // 6. Підтверджені знахідки — картки
  w.h2('Підтверджені знахідки');
  const confirmed = all.filter((x) => x.f.status === CONFIRMED);
  if (!confirmed.length) w.text('Підтверджених знахідок немає.');
  for (const { m, f } of confirmed) {
    const img = cropImage(await annotated(m), f, 55, 60);
    const lines = [
      `Сектор ${m.sector.name || '—'} · знахідка №${f.n}`,
      `Знімок: ${fmtTime(m.time)} (${m.source})`,
      `Впевненість: ${f.confidence.toFixed(2)} — ${CONF_NOTE}`,
      `Довжина ≈ ${Math.round(f.lengthPx)} px · площа маски ${f.areaPx} px`,
      `Кути дрона: ${droneText(m)}`,
      `Перевірено: ${fmtTime(f.reviewedAt)}`,
      `Коментар: ${f.comment || '—'}`,
    ];
    w.font(8.5);
    const textLines = lines.flatMap((l) => doc.splitTextToSize(l, CONTENT_W - 66));
    const h = Math.max(img.h, textLines.length * w.lineH(8.5)) + 6;
    w.need(h);
    doc.setDrawColor('#D63B3B');
    doc.setLineWidth(0.3);
    doc.rect(ML, w.y, CONTENT_W, h);
    doc.addImage(img.data, 'JPEG', ML + 3, w.y + 3, img.w, img.h);
    textLines.forEach((l, i) => {
      w.font(8.5, i === 0);
      doc.text(l, ML + 63, w.y + 3 + w.lineH(8.5) * (i + 0.8));
    });
    w.y += h + 3;
  }

  // 7–8. Не перевірені і відхилені — таблиці з мініатюрами
  const findingsTable = async (pairs) => {
    const rows = [];
    for (const { m, f } of pairs) {
      rows.push([{ image: cropImage(await annotated(m), f, 22, 22, 20) }, m.sector.name || '—',
        fmtTime(m.time), f.n, f.confidence.toFixed(2), f.comment || '—']);
    }
    w.table([
      { title: 'Фрагмент', w: 26 }, { title: 'Сектор', w: 18 }, { title: 'Знімок', w: 34 },
      { title: '№', w: 10, align: 'center' }, { title: 'Впевненість*', w: 24, align: 'center' },
      { title: 'Коментар', w: CONTENT_W - 112 },
    ], rows);
    w.text('* ' + CONF_NOTE, { size: 8, color: '#555555' });
  };
  const pending = all.filter((x) => x.f.status === PENDING);
  if (pending.length) {
    w.h2('Знахідки, які ще не перевірені людиною');
    w.text('Ці місця ще треба переглянути: їх не враховано в кольорах секторів.', { size: 8, color: '#555555' });
    await findingsTable(pending);
  }
  w.h2('Відхилені знахідки (хибні спрацювання)');
  const rejected = all.filter((x) => x.f.status === REJECTED);
  if (rejected.length) {
    w.text('Людина вирішила, що це не тріщини. Їх не враховано в кольорах секторів.', { size: 8, color: '#555555' });
    await findingsTable(rejected);
  } else {
    w.text('Відхилених знахідок немає.');
  }

  // 9. Список знімків — з нової сторінки
  doc.addPage();
  w.y = MT;
  w.h2('Список знімків');
  w.table([
    { title: 'Час', w: 32 }, { title: 'Джерело', w: 24 }, { title: 'Сектор', w: 24 },
    { title: 'Якість', w: 30 }, { title: 'Кути дрона', w: 44 }, { title: 'Знахідок', w: CONTENT_W - 154, align: 'center' },
  ], items.map((m) => [
    fmtTime(m.time), m.source,
    (m.sector.name || '—') + (m.sector.method ? ` (${m.sector.method})` : ''),
    m.quality.ok ? 'добра' : 'перезняти: ' + m.quality.reasons.join(', '),
    droneText(m), m.analysis ? m.analysis.findings.length : 'не аналізовано',
  ]));

  // Нижній колонтитул на кожній сторінці
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    w.font(7.5, false, '#666666');
    doc.text(`ReBuildDrone · ${survey.name.slice(0, 60)} · не є висновком про технічний стан будівлі`, ML, PAGE_H - 11);
    doc.text(`сторінка ${p}`, PAGE_W - MR, PAGE_H - 11, { align: 'right' });
  }
  doc.setProperties({ title: `Звіт ReBuildDrone — ${survey.name}`, author: 'ReBuildDrone' });

  const blob = doc.output('blob');
  const d = new Date();
  const p2 = (n) => String(n).padStart(2, '0');
  const name = `ReBuildDrone_zvit_${surveyId}_${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}_${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}.pdf`;
  const ms = performance.now() - t0;
  await saveReport({ surveyId, time: d.toISOString(), name, blob });
  await logTiming('PDF-звіт', ms, name, `знімків: ${items.length}; знахідок: ${all.length}`);
  return { blob, name, ms };
}

// Завантажити файл на комп'ютер (у папку «Завантаження»)
export function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
