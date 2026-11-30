// Головний файл: дивимось, що просить Python (args.kind), і малюємо потрібне.
import { onRender, ready, setHeight } from './protocol.js';
import { renderFacade } from './facade.js';
import { renderHorizon } from './horizon.js';

const root = document.getElementById('root');

onRender((args) => {
  if (args.kind === 'facade') renderFacade(root, args);
  else if (args.kind === 'horizon') renderHorizon(root, args);
  else root.textContent = 'Невідомий компонент: ' + args.kind;
});

// Коли змінюється розмір вмісту — повідомляємо Streamlit нову висоту
new ResizeObserver(() => setHeight(root.getBoundingClientRect().height + 4)).observe(root);

ready();
