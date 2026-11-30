// Банер угорі сторінки: назва, підзаголовок і чайка-талісман.
// Що вміє чайка:
// - кожні 8 секунд клює, присідає і робить «бомбочку» (анімація з css/hero.css);
// - наведи мишку — підстрибне і щось скаже;
// - клікни — скаже нову фразу і зробить «бомбочку» одразу;
// - через банер іноді пролітає ще одна чайка.

import { ARROW_SVG, GULL_PHRASES, GULL_SVG, MASCOT_SVG, SPARK_SVG } from './art.js';

// Перемішуємо фрази, щоб щоразу був інший порядок
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function renderHero(root, { tag, titlePlain, titleColor, subtitle }) {
  const g = GULL_SVG;
  root.innerHTML = `
    <div class="rb-hero">
      <div class="rb-flock">
        <span class="rb-gull g1">${g}</span><span class="rb-gull g2">${g}</span><span class="rb-gull g3">${g}</span>
      </div>
      <span class="rb-flyby">${g}</span>
      <div class="rb-mascot" role="button" tabindex="0" title="Чайка — талісман ReBuildDrone. Клікни!">
        ${MASCOT_SVG}<i class="rb-drop"></i><i class="rb-splat"></i>
      </div>
      <div class="rb-say"></div>
      <div class="rb-doodle rb-note-arrow"><span class="rb-hand">це Чайка</span>${ARROW_SVG}</div>
      <span class="rb-tag">${tag}</span>
      <h1>${titlePlain}<span>${titleColor}</span><i class="rb-spark">${SPARK_SVG}</i><i class="rb-spark small">${SPARK_SVG}</i></h1>
      <p>${subtitle}</p>
    </div>`;

  const phrases = shuffle(GULL_PHRASES);
  let index = 0;
  let hideTimer = null;
  const bubble = root.querySelector('.rb-say');
  bubble.textContent = phrases[0];

  // Перезапускаємо анімацію так, щоб «бомбочка» впала майже одразу
  function poopNow() {
    root.querySelectorAll('.rb-mascot svg, .rb-drop, .rb-splat').forEach((el) => {
      el.style.animation = 'none';
      void el.offsetWidth;                // змушуємо браузер «забути» стару анімацію
      el.style.animation = '';
      el.style.animationDelay = '-5.2s';  // 70% циклу (момент «бомбочки») — через 0,4 с
    });
  }

  function poke() {
    index = (index + 1) % phrases.length;
    bubble.textContent = phrases[index];
    bubble.classList.add('show');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => bubble.classList.remove('show'), 3500);
    poopNow();
  }

  const gull = root.querySelector('.rb-mascot');
  gull.addEventListener('click', poke);
  gull.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); poke(); }
  });
}
