// Підсумки за секторами: скільки знімків і знахідок у кожному секторі A1–C3.
// Використовується на схемі фасаду і в PDF-звіті.
//
// Колір сектора — за кількістю ПІДТВЕРДЖЕНИХ людиною тріщин:
//   0 — зелений, 1–2 — жовтий, 3 і більше — червоний.

import { SECTOR_NAMES } from '../config.js';
import { listImages } from '../store/db.js';
import { CONFIRMED, PENDING, REJECTED } from './analysis.js';

export const GREEN = '#34D399';
export const YELLOW = '#FFC83D';
export const RED = '#FF4D6D';

export function sectorColor(confirmed) {
  if (confirmed >= 3) return RED;
  if (confirmed >= 1) return YELLOW;
  return GREEN;
}

// Словами — для таблиці у звіті
export function sectorLevel(confirmed) {
  if (confirmed >= 3) return 'червоний (3+)';
  if (confirmed >= 1) return 'жовтий (1–2)';
  return 'зелений (0)';
}

// Повертає {A1: {...}, …, C3: {...}, none: {...}} — none: знімки без сектора.
// У кожному: images, confirmed, rejected, pending, color, findings (з imageId та imageTime).
export async function bySector(surveyId) {
  const items = await listImages(surveyId);
  const result = {};
  for (const name of [...SECTOR_NAMES, 'none']) {
    result[name] = { images: 0, confirmed: 0, rejected: 0, pending: 0, findings: [] };
  }
  for (const img of items) {
    const s = result[SECTOR_NAMES.includes(img.sector.name) ? img.sector.name : 'none'];
    s.images++;
    for (const f of img.analysis?.findings || []) {
      if (f.status === CONFIRMED) s.confirmed++;
      else if (f.status === REJECTED) s.rejected++;
      else if (f.status === PENDING) s.pending++;
      s.findings.push({ ...f, imageId: img.id, imageTime: img.time });
    }
  }
  for (const s of Object.values(result)) s.color = sectorColor(s.confirmed);
  return result;
}
