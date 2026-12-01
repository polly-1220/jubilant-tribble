// Зв'язок сторінки з фоновим потоком OpenCV (vision/worker.js).
// Сама сторінка OpenCV не вантажить — тому вона не «замерзає», поки бібліотека запускається.

// Кадр зменшуємо до ширини 1280: так різкість порівнянна з Python-версією (вона теж міряє на 1280),
// і в потік передається менше даних.
export const ANALYZE_WIDTH = 1280;

let worker = null;
let readyPromise = null;
let nextId = 1;
const waiting = new Map();   // номер запиту -> {resolve, reject}

function startWorker() {
  if (worker) return;
  worker = new Worker('js/vision/worker.js');   // звичайний (не module) потік: йому потрібен importScripts
  readyPromise = new Promise((resolve, reject) => {
    worker.addEventListener('message', (e) => {
      const msg = e.data;
      if (msg.type === 'ready') return resolve();
      if (msg.type === 'failed') return reject(new Error('OpenCV не запустився: ' + msg.error));
      const w = waiting.get(msg.id);
      if (!w) return;
      waiting.delete(msg.id);
      if (msg.error) w.reject(new Error(msg.error));
      else w.resolve(msg);
    });
    worker.addEventListener('error', (e) => reject(new Error('Не вдалося запустити OpenCV: ' + (e.message || 'файл web/lib/opencv.js'))));
  });
}

// Promise, який виконується, коли OpenCV готовий (для позначки в бічній панелі)
export function loadOpenCv() {
  startWorker();
  return readyPromise;
}

// Аналіз кадру: повертає {sharpness, brightness, markers}; markers — у координатах вихідного кадру
export async function analyzeImage(canvas) {
  startWorker();
  await readyPromise;   // якщо OpenCV не запустився — тут буде зрозуміла помилка, а не вічне очікування
  let src = canvas;
  if (canvas.width !== ANALYZE_WIDTH) {
    // різкість завжди міряємо на ширині 1280 (і менші кадри збільшуємо, як Python-версія)
    const k = ANALYZE_WIDTH / canvas.width;
    src = document.createElement('canvas');
    src.width = ANALYZE_WIDTH;
    src.height = Math.round(canvas.height * k);
    src.getContext('2d').drawImage(canvas, 0, 0, src.width, src.height);
  }
  const k = src.width / canvas.width;
  const image = src.getContext('2d').getImageData(0, 0, src.width, src.height);
  const result = await request({ type: 'analyze', image }, [image.data.buffer]);
  // координати міток — назад у розмір вихідного кадру
  const markers = result.markers.map((m) => {
    const corners = m.corners.map(([x, y]) => [x / k, y / k]);
    const center = [corners.reduce((s, p) => s + p[0], 0) / 4, corners.reduce((s, p) => s + p[1], 0) / 4];
    return { id: m.id, corners, center };
  });
  return { sharpness: result.sharpness, brightness: result.brightness, markers };
}

// Надіслати запит у фоновий потік і дочекатися відповіді
async function request(message, transfer = []) {
  startWorker();
  await readyPromise;
  const id = nextId++;
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject });
    worker.postMessage({ id, ...message }, transfer);
  });
}

// Кадр потрібної ширини як ImageData (k — у скільки разів зменшено)
function imageAtWidth(source, width) {
  const w = Math.min(width, source.width);
  const k = w / source.width;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = Math.round(source.height * k);
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  return { image: c.getContext('2d').getImageData(0, 0, c.width, c.height), k };
}

// Повертає знахідки в координатах ВИХІДНОГО фото
function scaleFindings(findings, k) {
  const f = 1 / k;
  return findings.map((x) => ({
    ...x,
    bbox: x.bbox.map((v) => v * f),
    polygons: x.polygons.map((poly) => poly.map(([px, py]) => [px * f, py * f])),
    areaPx: x.areaPx * f * f,
    lengthPx: x.lengthPx * f,
  }));
}

// Заглушка пошуку тріщин (як у Python: працює на ширині 1024)
export async function runStub(source, confThr) {
  const { image, k } = imageAtWidth(source, 1024);
  const res = await request({ type: 'stub', image, confThr }, [image.data.buffer]);
  return scaleFindings(res.findings, k);
}

// AI-модель: завантаження файлу .onnx і запуск
export async function loadModel(bytes) {
  return (await request({ type: 'model-load', bytes }, [bytes])).info;
}

export async function runModel(source, confThr) {
  const { image, k } = imageAtWidth(source, 1920);
  const res = await request({ type: 'model-run', image, confThr }, [image.data.buffer]);
  return scaleFindings(res.findings, k);
}
