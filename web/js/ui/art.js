// Малюнки (SVG) і жарти чайки — використовуються в різних частинах сайту.

// Чайка-«галочка» для неба: дві вигнуті лінії-крила. Колір — як у тексту навколо.
export const GULL_SVG =
  '<svg viewBox="0 0 48 20" width="100%" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M2 11 Q 13 -1 24 14 Q 35 -1 46 11"/></svg>';

// Чайка-талісман: стоїть боком, дивиться ліворуч.
// Біле тіло, сіре крило з чорним кінчиком, жовтий дзьоб з червоною плямкою, помаранчеві лапи.
export const MASCOT_SVG = `<svg viewBox="0 0 130 120" xmlns="http://www.w3.org/2000/svg" role="img">
  <title>Чайка — талісман ReBuildDrone</title>
  <g stroke="#E8913A" stroke-width="3.2" stroke-linecap="round" fill="none">
    <path d="M62 86 L60 106 M60 106 L52 108 M60 106 L64 109"/>
    <path d="M72 86 L74 106 M74 106 L66 108 M74 106 L80 109"/>
  </g>
  <path d="M100 66 L124 62 L118 72 L104 76 Z" fill="#2B3440"/>
  <path d="M30 40 C30 28 40 21 50 22 C61 23 66 32 64 42 C63 47 65 50 72 51
           C88 52 104 58 112 66 C104 80 86 90 66 88 C46 86 36 74 38 62
           C39 55 33 50 31 46 Z"
        fill="#FFFFFF" stroke="#0F2A4A" stroke-width="2.4" stroke-linejoin="round"/>
  <path d="M60 60 C76 52 98 56 114 66 L124 70 L110 74 C94 80 72 80 60 70 Z"
        fill="#AFBCCB" stroke="#0F2A4A" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="M108 64 L124 70 L110 74 Z" fill="#2B3440"/>
  <circle cx="114" cy="69.5" r="1.4" fill="#FFFFFF"/>
  <path d="M70 64 C80 61 92 62 102 66" stroke="#8B9AAD" stroke-width="1.6" fill="none" stroke-linecap="round"/>
  <path d="M32 37 L12 42 L31 45 Z" fill="#F5B82E" stroke="#0F2A4A" stroke-width="1.6" stroke-linejoin="round"/>
  <path d="M31 41.5 L13 42" stroke="#C88A12" stroke-width="1.2"/>
  <circle cx="19" cy="43.4" r="1.8" fill="#E3473C"/>
  <circle cx="42" cy="33" r="3" fill="#0F2A4A"/>
  <circle cx="43" cy="32" r="1" fill="#FFFFFF"/>
</svg>`;

// Каракулі «від руки»: кривенька стрілка і зірочка-блискітка
export const ARROW_SVG =
  '<svg viewBox="0 0 120 50" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M6 10 C 30 34, 70 44, 108 30"/><path d="M96 22 L 110 29 L 99 41"/></svg>';
export const SPARK_SVG =
  '<svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">' +
  '<path d="M12 2 L12 22 M2 12 L22 12 M5 5 L19 19 M19 5 L5 19" style="stroke-width:2.2"/></svg>';

// Що каже чайка в банері (наведи мишку або клікни)
export const GULL_PHRASES = [
  'Ка-ка! Я тут головна по тріщинах.',
  'Не дивись на мене, дивись на фасад.',
  'Я теж дрон. Просто органічний.',
  'Тріщину бачу, хліба не бачу. Непорядок.',
  'Тримай дрон рівно, я ж тримаю.',
  'Звіт буде. Хліб принесеш?',
  'Ця крапля внизу — не тріщина. Не підтверджуй.',
  'Я б перевірила сектор B2. Просто відчуття.',
];

// Маленька чайка-талісман для вставки в текст (ширина в пікселях)
export function mascotHtml(width) {
  return `<span class="rb-pet" style="width:${width}px">${MASCOT_SVG}</span>`;
}

// Порожній блок з чайкою і текстом
export function emptyHtml(text) {
  return `<div class="rb-empty">${mascotHtml(62)}${text}</div>`;
}

// Позначка: кольорова крапка + текст
export function pill(text, color) {
  return `<span class="rb-pill"><span class="rb-dot" style="background:${color}"></span>${text}</span>`;
}
