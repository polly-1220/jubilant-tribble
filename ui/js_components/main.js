// Головний файл: дивимось, що просить Python (args.kind), і малюємо потрібне.
import { onRender, ready, setHeight } from './protocol.js';
import { renderFacade } from './facade.js';
import { renderHorizon } from './horizon.js';
import { renderHero } from './hero.js';
import { renderCharts } from './charts.js';
import { renderFindings } from './findings.js';

const root = document.getElementById('root');

onRender((args) => {
  if (args.kind === 'facade') renderFacade(root, args);
  else if (args.kind === 'horizon') renderHorizon(root, args);
  else if (args.kind === 'hero') renderHero(root, args);
  else if (args.kind === 'charts') renderCharts(root, args);
  else if (args.kind === 'findings') renderFindings(root, args);
  else root.textContent = 'Невідомий компонент: ' + args.kind;
});

// Коли змінюється розмір вмісту — повідомляємо Streamlit нову висоту
new ResizeObserver(() => setHeight(root.getBoundingClientRect().height + 4)).observe(root);

ready();
