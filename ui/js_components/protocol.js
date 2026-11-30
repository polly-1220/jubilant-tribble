// Зв'язок JavaScript-сторінки зі Streamlit (Python).
// Streamlit і сторінка обмінюються повідомленнями postMessage:
//   Python -> JS:  "streamlit:render"            (нові дані, args)
//   JS -> Python:  "streamlit:componentReady"     (сторінка готова)
//                  "streamlit:setFrameHeight"     (яка висота потрібна віконцю)
//                  "streamlit:setComponentValue"  (відповідь для Python, наприклад вибраний сектор)

function send(type, data = {}) {
  window.parent.postMessage({ isStreamlitMessage: true, type, ...data }, '*');
}

// Викликати один раз, коли сторінка завантажилась
export function ready() {
  send('streamlit:componentReady', { apiVersion: 1 });
}

// Python надіслав нові дані — викликаємо callback(args)
export function onRender(callback) {
  window.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'streamlit:render') {
      callback(event.data.args || {});
    }
  });
}

// Повідомити Streamlit, яка висота потрібна (щоб не було прокрутки)
let lastHeight = 0;
export function setHeight(height) {
  const h = Math.ceil(height);
  if (h !== lastHeight) {
    lastHeight = h;
    send('streamlit:setFrameHeight', { height: h });
  }
}

// Надіслати значення в Python (воно повернеться з виклику компонента)
export function setValue(value) {
  send('streamlit:setComponentValue', { value, dataType: 'json' });
}
