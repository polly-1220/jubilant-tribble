// Банер угорі сторінки: назва, підзаголовок і чайка-талісман.
// Що вміє чайка:
// - кожні 8 секунд клює, присідає і робить «бомбочку» (анімація з hero.css);
// - наведи мишку — підстрибне і щось скаже;
// - клікни — скаже нову фразу і зробить «бомбочку» одразу;
// - через банер іноді пролітає ще одна чайка.

let built = false;
let phrases = [];
let phraseIndex = 0;
let hideTimer = null;

function loadCss() {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = './hero.css';
  document.head.appendChild(link);
}

// Перемішуємо фрази, щоб щоразу був інший порядок
function shuffle(list) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Перезапускаємо анімацію так, щоб «бомбочка» впала майже одразу
function poopNow(root) {
  const parts = root.querySelectorAll('.rb-mascot svg, .rb-drop, .rb-splat');
  parts.forEach((el) => {
    el.style.animation = 'none';
    void el.offsetWidth;                // змушуємо браузер «забути» стару анімацію
    el.style.animation = '';
    el.style.animationDelay = '-5.2s';  // 70% циклу (момент «бомбочки») — через 0,4 с
  });
}

function say(root, text) {
  const bubble = root.querySelector('.rb-say');
  bubble.textContent = text;
  bubble.classList.add('show');
  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => bubble.classList.remove('show'), 3500);
}

function build(root, a) {
  const g = a.gull || '';
  root.innerHTML = `
    <div class="rb-hero">
      <div class="rb-flock">
        <span class="rb-gull g1">${g}</span><span class="rb-gull g2">${g}</span><span class="rb-gull g3">${g}</span>
      </div>
      <span class="rb-flyby">${g}</span>
      <div class="rb-mascot" role="button" tabindex="0" title="Чайка — талісман ReBuildDrone. Клікни!">
        ${a.mascot || ''}<i class="rb-drop"></i><i class="rb-splat"></i>
      </div>
      <div class="rb-say"></div>
      <div class="rb-doodle rb-note-arrow"><span class="rb-hand">це Чайка</span>${a.arrow || ''}</div>
      <span class="rb-tag">${a.tag || ''}</span>
      <h1>${a.title_plain || ''}<span>${a.title_color || ''}</span><i class="rb-spark">${a.spark || ''}</i><i class="rb-spark small">${a.spark || ''}</i></h1>
      <p>${a.subtitle || ''}</p>
    </div>`;

  phrases = shuffle(a.phrases || ['Ка-ка!']);
  root.querySelector('.rb-say').textContent = phrases[0];

  const gull = root.querySelector('.rb-mascot');
  const onPoke = () => {
    phraseIndex = (phraseIndex + 1) % phrases.length;
    say(root, phrases[phraseIndex]);
    poopNow(root);
  };
  gull.addEventListener('click', onPoke);
  gull.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPoke(); } });
}

export function renderHero(root, args) {
  if (!built) {
    loadCss();
    build(root, args);
    built = true;
  }
}
