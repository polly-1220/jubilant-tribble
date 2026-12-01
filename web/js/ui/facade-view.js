// Інтерактивна схема фасаду: 9 секторів A1–C3.
// - колір сектора: за кількістю ПІДТВЕРДЖЕНИХ тріщин (колір приходить з Python);
// - наведи мишку — сектор підсвічується і з'являється підказка;
// - клікни — сектор вибрано, нижче з'являться його знахідки; клікни ще раз — вибір знято.

import { MASCOT_SVG } from './art.js';

// Розміри креслення (умовні одиниці SVG)
const W = 720, H = 500;
const X0 = 70, Y0 = 100;           // лівий верхній кут фасаду
const FW = 600, FH = 360;          // ширина і висота фасаду
const CW = FW / 3, CH = FH / 3;    // один сектор
const NAMES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];

let state = { selected: null, args: {} };
let tip = null;

// Світлий відтінок кольору: alpha = 0 — білий, 1 — сам колір
function tint(hex, alpha) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const mix = (v) => Math.round(255 - (255 - v) * alpha);
  return '#' + c.map((v) => mix(v).toString(16).padStart(2, '0')).join('');
}

// Чайка-«галочка» в небі (той самий малюнок, що й у банері)
function flyingGull(x, y, width, color) {
  const k = width / 48;
  return `<path transform="translate(${x} ${y}) scale(${k.toFixed(3)})" d="M2 11 Q 13 -1 24 14 Q 35 -1 46 11"
    fill="none" stroke="${color}" stroke-width="${(2.4 / k).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"/>`;
}

// Вставляємо SVG-чайку-талісмана всередину схеми (x, y — лівий верхній кут)
function mascot(svg, x, y, width) {
  const h = width * 120 / 130;
  return svg.replace('<svg viewBox="0 0 130 120"',
    `<svg x="${x}" y="${y}" width="${width}" height="${h.toFixed(1)}" viewBox="0 0 130 120"`);
}

function buildSvg(args) {
  const { stats = {}, colors = {}, mascot: mascotSvg = MASCOT_SVG } = args;
  const ink = colors.ink || '#0F2A4A', muted = colors.muted || '#5E7391';
  const line = colors.line || '#D3DDEA', blue = colors.blue || '#1E6BFF';
  const p = [];
  p.push(`<svg viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"
    style="width:100%;max-width:640px;height:auto;display:block;margin:0 auto">`);

  // Чайки в небі і талісман на даху
  p.push(flyingGull(X0 + FW - 215, Y0 - 58, 44, muted));
  p.push(flyingGull(X0 + FW - 160, Y0 - 66, 30, muted));

  // Дах-парапет, цоколь, земля зі штрихуванням
  p.push(`<rect x="${X0 - 12}" y="${Y0 - 26}" width="${FW + 24}" height="26" fill="#E4EAF2" stroke="${ink}" stroke-width="1.5"/>`);
  if (mascotSvg) p.push(mascot(mascotSvg, X0 + 6, Y0 - 26 - 66 * 120 / 130 * 0.91, 66));
  p.push(`<rect x="${X0 - 6}" y="${Y0 + FH}" width="${FW + 12}" height="16" fill="#C9D3DF" stroke="${ink}" stroke-width="1.5"/>`);
  p.push(`<line x1="20" y1="${Y0 + FH + 16}" x2="${W - 20}" y2="${Y0 + FH + 16}" stroke="${ink}" stroke-width="2"/>`);
  for (let i = 0; i < 14; i++) {
    const x = 30 + i * 49;
    p.push(`<line x1="${x}" y1="${Y0 + FH + 16}" x2="${x - 12}" y2="${Y0 + FH + 28}" stroke="${muted}" stroke-width="1"/>`);
  }

  // Сектори
  NAMES.forEach((name, i) => {
    const r = Math.floor(i / 3), c = i % 3;
    const x = X0 + c * CW, y = Y0 + r * CH;
    const s = stats[name] || { confirmed: 0, pending: 0, images: 0, color: '#34D399' };
    const fill = s.confirmed ? tint(s.color, 0.28) : '#FFFFFF';
    p.push(`<g class="sector" data-name="${name}" style="cursor:pointer">`);
    p.push(`<rect class="cell" x="${x}" y="${y}" width="${CW}" height="${CH}" fill="${fill}" stroke="${line}" stroke-width="1"/>`);
    for (const wx of [x + CW * 0.22, x + CW * 0.58]) {   // вікна — ледь помітно
      p.push(`<rect x="${wx.toFixed(1)}" y="${(y + CH * 0.56).toFixed(1)}" width="${(CW * 0.2).toFixed(1)}" height="${(CH * 0.34).toFixed(1)}" fill="none" stroke="#D5DDE8"/>`);
    }
    p.push(`<rect x="${x + 1}" y="${y + 1}" width="${CW - 2}" height="5" fill="${s.color}"/>`);
    p.push(`<text x="${x + 14}" y="${y + 34}" font-size="22" font-weight="800" fill="${ink}">${name}</text>`);
    p.push(`<text x="${x + 14}" y="${y + 54}" font-size="12" fill="${muted}">підтв. ${s.confirmed} · знімків ${s.images}</text>`);
    if (s.pending) {
      p.push(`<text x="${x + CW - 12}" y="${y + 34}" font-size="12" text-anchor="end" fill="#B07800">не перевір. ${s.pending}</text>`);
    }
    // Прозорий прямокутник зверху — для наведення мишки (рамка з'являється через CSS)
    p.push(`<rect class="hover" x="${x + 2}" y="${y + 2}" width="${CW - 4}" height="${CH - 4}" fill="transparent" stroke="${blue}" stroke-width="3" stroke-opacity="0"/>`);
    p.push('</g>');
  });

  // Контур фасаду
  p.push(`<rect x="${X0}" y="${Y0}" width="${FW}" height="${FH}" fill="none" stroke="${ink}" stroke-width="2" pointer-events="none"/>`);

  // Вибраний сектор — синя рамка
  if (state.selected) {
    const i = NAMES.indexOf(state.selected);
    const r = Math.floor(i / 3), c = i % 3;
    p.push(`<rect x="${X0 + c * CW + 2}" y="${Y0 + r * CH + 2}" width="${CW - 4}" height="${CH - 4}" fill="none" stroke="${blue}" stroke-width="4" pointer-events="none"/>`);
  }

  // Підписи колонок і рядів
  for (let c = 0; c < 3; c++) {
    p.push(`<text x="${X0 + c * CW + CW / 2}" y="${Y0 - 36}" font-size="13" text-anchor="middle" font-weight="700" fill="${muted}">${c + 1}</text>`);
  }
  'ABC'.split('').forEach((letter, r) => {
    p.push(`<text x="${X0 - 30}" y="${Y0 + r * CH + CH / 2 + 5}" font-size="13" text-anchor="middle" font-weight="700" fill="${muted}">${letter}</text>`);
  });
  p.push('</svg>');
  return p.join('');
}

function draw(root) {
  const args = state.args;
  root.innerHTML = `
    <style>
      .sector:hover .hover { stroke-opacity: .55; }
      .facade-tip { position: fixed; pointer-events: none; display: none; z-index: 5;
        background: #0F2A4A; color: #fff; font-size: 12px; line-height: 1.5;
        padding: 6px 10px; border-radius: 6px; box-shadow: 0 4px 12px rgba(15,42,74,.25); }
      .facade-hint { text-align: center; font-size: 12px; color: #5E7391; margin-top: 4px; }
    </style>
    ${buildSvg(args)}
    <div class="facade-hint">Клікни на сектор, щоб побачити його знахідки</div>
    <div class="facade-tip"></div>`;
  tip = root.querySelector('.facade-tip');

  root.querySelectorAll('.sector').forEach((g) => {
    const name = g.dataset.name;
    g.addEventListener('click', () => {
      // Клік по вибраному сектору знімає вибір
      state.selected = state.selected === name ? null : name;
      state.onSelect?.(state.selected);
      draw(root);
    });
    g.addEventListener('mousemove', (e) => {
      const s = (args.stats || {})[name] || {};
      tip.innerHTML = `<b>${name}</b> · знімків ${s.images || 0}<br>` +
        `підтверджено ${s.confirmed || 0} · не перевірено ${s.pending || 0} · відхилено ${s.rejected || 0}`;
      tip.style.left = Math.min(e.clientX + 14, window.innerWidth - 260) + 'px';
      tip.style.top = (e.clientY + 14) + 'px';
      tip.style.display = 'block';
    });
    g.addEventListener('mouseleave', () => { tip.style.display = 'none'; });
  });
}

export function renderFacade(root, args) {
  state.args = args;
  state.onSelect = args.onSelect;   // що робити, коли клікнули сектор
  // Python знає, який сектор вибрано (наприклад, після перезавантаження сторінки)
  if (args.selected !== undefined) state.selected = args.selected;
  draw(root);
}
