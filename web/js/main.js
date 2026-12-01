// Головний файл сайту: банер, бічна панель і перемикання розділів.

import { COLORS } from './config.js';
import { loadOpenCv } from './vision/opencv.js';
import { emptyHtml, mascotHtml, pill } from './ui/art.js';
import { renderAiTab } from './ui/ai-tab.js';
import { renderCameraTab } from './ui/camera-tab.js';
import { renderDroneTab } from './ui/drone-tab.js';
import { renderHero } from './ui/hero.js';
import { renderSurveys } from './ui/surveys.js';

// ---------- Банер ----------
renderHero(document.getElementById('hero'), {
  tag: 'Дрон «Чайка» · обстеження фасадів',
  titlePlain: 'ReBuild',
  titleColor: 'Drone',
  subtitle: 'Пошук тріщин на фасаді макета: стабілізація дрона, зйомка, AI-аналіз і перевірка людиною.',
});

// ---------- Бічна панель ----------
const checks = [
  ['Chrome · USB (Web Serial)', 'serial' in navigator],
  ['Камера', !!navigator.mediaDevices?.getUserMedia],
];
document.getElementById('system-status').innerHTML =
  checks.map(([name, ok]) => pill(name, ok ? COLORS.green : COLORS.red)).join('') +
  ('serial' in navigator ? '' :
    '<div class="alert warn">Цей браузер не вміє працювати з дроном через USB. Відкрий сайт у Google Chrome.</div>');

// OpenCV (камера, мітки, якість) — великий файл, тому вантажимо його у фоні одразу після старту
const cvPill = document.createElement('div');
cvPill.innerHTML = pill('OpenCV · завантажується…', COLORS.yellow);
document.getElementById('system-status').prepend(cvPill);
setTimeout(() => {
  loadOpenCv()
    .then(() => { cvPill.innerHTML = pill('OpenCV · ArUco', COLORS.green); })
    .catch((e) => { cvPill.innerHTML = pill('OpenCV: помилка', COLORS.red) + `<div class="alert error">${e.message}</div>`; });
}, 800);

document.getElementById('sticky').innerHTML =
  '<div class="rb-sticky"><b>Справи на сьогодні:</b>' +
  '<s>1. зібрати дрон</s><br><s>2. написати програму</s><br>' +
  '3. знайти всі тріщини<br>4. не впустити дрон<br>5. погодувати чайку</div>';
document.getElementById('footer-gull').outerHTML = mascotHtml(40);

// ---------- Розділи ----------
renderSurveys(document.getElementById('survey-box'));
renderDroneTab(document.getElementById('section-drone'));
renderCameraTab(document.getElementById('section-camera'));
renderAiTab(document.getElementById('section-ai'));

// Розділи, які з'являться на наступних етапах переписування на JavaScript
const soon = {
  report: ['PDF-звіт', 'Етап 4: звіт PDF українською.'],
  facade: ['Схема фасаду', 'Етап 4: схема секторів A1–C3.'],
};
for (const [id, [title, text]] of Object.entries(soon)) {
  document.getElementById(`section-${id}`).innerHTML =
    `<h3>${title}</h3>${emptyHtml(`<b>Скоро буде.</b><br>${text}`)}`;
}

// Перемикання розділів (вибраний запам'ятовується в адресі: #drone, #camera, …)
const tabs = [...document.querySelectorAll('#tabs button')];
function show(section) {
  if (!tabs.some((t) => t.dataset.section === section)) section = 'drone';
  for (const t of tabs) {
    const active = t.dataset.section === section;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active);
    document.getElementById(`section-${t.dataset.section}`).classList.toggle('active', active);
  }
  history.replaceState(null, '', `#${section}`);
}
tabs.forEach((t) => t.addEventListener('click', () => show(t.dataset.section)));
show(location.hash.slice(1));
