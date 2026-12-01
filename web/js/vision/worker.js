// Фоновий потік (Web Worker) для OpenCV.
// OpenCV.js великий (~10 МБ), і його запуск займає кілька секунд. Якщо робити це на самій
// сторінці, вона «замерзає» і кнопки не натискаються. Тому вся робота з OpenCV — тут, окремо.
//
// Сторінка надсилає: {id, type, ...}. Види запитів:
//   'analyze'    — якість кадру і ArUco-мітки    → {id, sharpness, brightness, markers}
//   'stub'       — заглушка пошуку тріщин         → {id, findings}
//   'model-load' — завантажити AI-модель (.onnx)  → {id, info}
//   'model-run'  — пошук тріщин AI-моделлю        → {id, findings}
// Якщо щось пішло не так — {id, error}.

importScripts('../../lib/opencv.js', 'crack.js');

let cv = null;
let detector = null;

const ready = (async () => {
  let c = self.cv;
  if (c instanceof Promise) c = await c;                      // нові збірки віддають Promise
  else if (!c.Mat) await new Promise((r) => { c.onRuntimeInitialized = r; });
  cv = c;
  const dict = cv.getPredefinedDictionary(cv.DICT_4X4_50);    // ArUco: ID 0..8 = сектори A1..C3
  detector = new cv.aruco_ArucoDetector(dict, new cv.aruco_DetectorParameters(),
    new cv.aruco_RefineParameters(10, 3, true));
  self.postMessage({ type: 'ready' });
})().catch((e) => self.postMessage({ type: 'failed', error: String(e && e.message || e) }));

// Різкість (дисперсія Лапласіана) і яскравість (середнє сірого) — як у Python-версії
function measure(gray) {
  const lap = new cv.Mat(), mean = new cv.Mat(), std = new cv.Mat();
  cv.Laplacian(gray, lap, cv.CV_64F);
  cv.meanStdDev(lap, mean, std);
  const sharpness = std.doubleAt(0, 0) ** 2;
  const brightness = cv.mean(gray)[0];
  lap.delete(); mean.delete(); std.delete();
  return { sharpness, brightness };
}

function findMarkers(gray) {
  const corners = new cv.MatVector(), ids = new cv.Mat(), rejected = new cv.MatVector();
  detector.detectMarkers(gray, corners, ids, rejected);
  const found = [];
  for (let i = 0; i < corners.size(); i++) {
    const c = corners.get(i).data32F;
    found.push({ id: ids.data32S[i], corners: [[c[0], c[1]], [c[2], c[3]], [c[4], c[5]], [c[6], c[7]]] });
  }
  corners.delete(); ids.delete(); rejected.delete();
  return found;
}

self.onmessage = async (e) => {
  const { id, type, image } = e.data;
  try {
    await ready;
    if (!cv) throw new Error('OpenCV не запустився');
    if (type === 'analyze') {
      const rgba = cv.matFromImageData(image);
      const gray = new cv.Mat();
      cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
      const result = { id, ...measure(gray), markers: findMarkers(gray) };
      rgba.delete(); gray.delete();
      self.postMessage(result);
    } else if (type === 'stub') {
      self.postMessage({ id, findings: stubPredict(image, e.data.confThr) });
    } else if (type === 'model-load') {
      self.postMessage({ id, info: await loadModel(e.data.bytes) });
    } else if (type === 'model-run') {
      self.postMessage({ id, findings: await modelPredict(image, e.data.confThr) });
    }
  } catch (err) {
    self.postMessage({ id, error: String(err && err.message || err) });
  }
};
