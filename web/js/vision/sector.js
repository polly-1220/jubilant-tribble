// Визначення сектора макета за ArUco-мітками (як у Python-версії).
// Словник DICT_4X4_50, ID 0..8 відповідають секторам A1..C3.
// Якщо на кадрі кілька міток — беремо ту, що найближча до центру кадру (на неї дивиться камера).

import { SECTOR_NAMES } from '../config.js';

// markers — знайдені мітки [{id, corners, center}] (шукає їх OpenCV у vision/worker.js).
// Повертає {name, method, arucoIds}: name — назва сектора або null. Беремо лише ID 0..8.
export function findSector(allMarkers, width, height) {
  const markers = allMarkers.filter((m) => m.id >= 0 && m.id < SECTOR_NAMES.length);
  if (markers.length === 0) return { name: null, method: null, arucoIds: [] };
  const dist = (m) => Math.hypot(m.center[0] - width / 2, m.center[1] - height / 2);
  const best = markers.reduce((a, b) => (dist(b) < dist(a) ? b : a));
  return {
    name: SECTOR_NAMES[best.id],
    method: 'ArUco',
    arucoIds: markers.map((m) => m.id).sort((a, b) => a - b),
  };
}

// Малює знайдені мітки і назви секторів поверх кадру (scale — масштаб від кадру до полотна)
export function drawMarkers(ctx, allMarkers, scale = 1) {
  const markers = allMarkers.filter((m) => m.id >= 0 && m.id < SECTOR_NAMES.length);
  ctx.save();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#16B877';
  ctx.fillStyle = '#FF4D6D';
  ctx.font = '700 28px Montserrat, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const m of markers) {
    ctx.beginPath();
    m.corners.forEach(([x, y], i) => (i ? ctx.lineTo(x * scale, y * scale) : ctx.moveTo(x * scale, y * scale)));
    ctx.closePath();
    ctx.stroke();
    ctx.fillText(SECTOR_NAMES[m.id], m.center[0] * scale, m.center[1] * scale);
  }
  ctx.restore();
}
