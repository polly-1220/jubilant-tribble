// Пошук тріщин (працює у фоновому потоці разом з OpenCV, підключається з worker.js).
//
// Два режими — як у Python-версії:
// 1) Справжня AI-модель YOLO-seg у форматі ONNX (crack_seg.onnx, навчена в Ultralytics і
//    експортована командою: yolo export model=best.pt format=onnx). Запускаємо через onnxruntime-web.
// 2) ЗАГЛУШКА — якщо моделі немає. Це НЕ штучний інтелект, а простий алгоритм:
//    шукає на фото тонкі темні видовжені лінії. Потрібна, щоб решта програми вже працювала.
//
// Обидва режими повертають однаковий список знахідок (у координатах кадру, який надіслала сторінка):
//   {bbox: [x, y, w, h], confidence: 0..1, polygons: [[[x,y], ...], ...], areaPx, lengthPx}
// polygons — контур маски тріщини (щоб намалювати її кольором поверх фото).

/* global cv, ort, findMarkers */

// ---------- спільні помічники ----------

// Контури бінарної маски (0/255) → масиви точок, зсунуті на (dx, dy) і помножені на k
function maskToPolygons(mask, dx, dy, k) {
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(mask, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_SIMPLE);
  const polys = [];
  for (let i = 0; i < contours.size(); i++) {
    const d = contours.get(i).data32S;
    const pts = [];
    for (let j = 0; j < d.length; j += 2) pts.push([(d[j] + dx) * k, (d[j + 1] + dy) * k]);
    if (pts.length >= 2) polys.push(pts);
  }
  contours.delete(); hierarchy.delete();
  return polys;
}

// Точки контуру фігури (у OpenCV.js немає findNonZero, тож беремо контури —
// для найменшого прямокутника навколо фігури цього досить). Повертає cv.Mat або null.
function maskPoints(mask) {
  const contours = new cv.MatVector();
  const hierarchy = new cv.Mat();
  cv.findContours(mask, contours, hierarchy, cv.RETR_EXTERNAL, cv.CHAIN_APPROX_NONE);
  const flat = [];
  for (let i = 0; i < contours.size(); i++) flat.push(...contours.get(i).data32S);
  contours.delete(); hierarchy.delete();
  return flat.length >= 10 ? cv.matFromArray(flat.length / 2, 1, cv.CV_32SC2, flat) : null;
}

// Найменший прямокутник навколо фігури: {width, height} або null
function minRect(mask) {
  const pts = maskPoints(mask);
  if (!pts) return null;
  const rr = cv.minAreaRect(pts);
  pts.delete();
  return rr.size;
}

// Довжина видовженої фігури: довша сторона найменшого прямокутника навколо неї
function maskLength(mask) {
  const r = minRect(mask);
  return r ? Math.max(r.width, r.height) : 0;
}

// ---------- 2) ЗАГЛУШКА (не AI) ----------
// image — ImageData шириною ~1024. Повертає знахідки в координатах цього кадру.
function stubPredict(image, confThr) {
  const rgba = cv.matFromImageData(image);
  const gray = new cv.Mat();
  cv.cvtColor(rgba, gray, cv.COLOR_RGBA2GRAY);
  rgba.delete();
  const markers = findMarkers(gray);          // ArUco-мітки (шукаємо до розмиття)
  cv.GaussianBlur(gray, gray, new cv.Size(3, 3), 0);

  // «Чорний капелюх» підсвічує тонкі темні деталі на світлішому фоні
  const kernel = cv.getStructuringElement(cv.MORPH_ELLIPSE, new cv.Size(17, 17));
  const blackhat = new cv.Mat();
  cv.morphologyEx(gray, blackhat, cv.MORPH_BLACKHAT, kernel);
  const mean = new cv.Mat(), std = new cv.Mat();
  cv.meanStdDev(blackhat, mean, std);
  const thr = Math.max(30, mean.doubleAt(0, 0) + 4 * std.doubleAt(0, 0));
  const bw = new cv.Mat();
  cv.threshold(blackhat, bw, thr, 255, cv.THRESH_BINARY);

  // ArUco-мітки теж чорні — прибираємо їх разом з білою рамкою і краєм паперу
  // (зона у 1.8 раза більша за саму мітку), щоб не плутати з тріщинами
  for (const m of markers) {
    const cx = m.corners.reduce((s, p) => s + p[0], 0) / 4;
    const cy = m.corners.reduce((s, p) => s + p[1], 0) / 4;
    const flat = m.corners.flatMap(([x, y]) => [Math.round(cx + (x - cx) * 1.8), Math.round(cy + (y - cy) * 1.8)]);
    const poly = cv.matFromArray(4, 1, cv.CV_32SC2, flat);
    const polys = new cv.MatVector();
    polys.push_back(poly);
    cv.fillPoly(bw, polys, new cv.Scalar(0));
    poly.delete(); polys.delete();
  }

  const ones = cv.Mat.ones(3, 3, cv.CV_8U);
  cv.morphologyEx(bw, bw, cv.MORPH_CLOSE, ones);
  const labels = new cv.Mat(), stats = new cv.Mat(), centroids = new cv.Mat();
  const n = cv.connectedComponentsWithStats(bw, labels, stats, centroids, 8, cv.CV_32S);

  const findings = [];
  for (let i = 1; i < n; i++) {
    const area = stats.intAt(i, cv.CC_STAT_AREA);
    if (area < 40) continue;
    // працюємо лише з шматочком кадру навколо фігури (з запасом 2 px для розширення)
    const x0 = Math.max(stats.intAt(i, cv.CC_STAT_LEFT) - 2, 0);
    const y0 = Math.max(stats.intAt(i, cv.CC_STAT_TOP) - 2, 0);
    const x1 = Math.min(stats.intAt(i, cv.CC_STAT_LEFT) + stats.intAt(i, cv.CC_STAT_WIDTH) + 2, labels.cols);
    const y1 = Math.min(stats.intAt(i, cv.CC_STAT_TOP) + stats.intAt(i, cv.CC_STAT_HEIGHT) + 2, labels.rows);
    const roi = labels.roi(new cv.Rect(x0, y0, x1 - x0, y1 - y0));
    const lo = new cv.Mat(roi.rows, roi.cols, roi.type(), [i, 0, 0, 0]);
    const comp = new cv.Mat();
    cv.inRange(roi, lo, lo, comp);              // 255 там, де саме ця фігура
    roi.delete(); lo.delete();

    const size = minRect(comp);
    if (!size) { comp.delete(); continue; }
    const rw = size.width, rh = size.height;
    const length = Math.max(rw, rh), width = Math.max(Math.min(rw, rh), 1);
    const fill = area / Math.max(rw * rh, 1);
    // тріщина — довга і тонка (або звивиста, тоді заповнення рамки мале)
    if (length < 40 || (length / width < 4 && fill > 0.35)) { comp.delete(); continue; }
    // «умовна впевненість» заглушки — що довша лінія, то більше
    const score = Math.min(0.75, Math.max(0.3, 0.3 + 0.12 * Math.log(length / 40 + 1)));
    if (score < confThr) { comp.delete(); continue; }

    cv.dilate(comp, comp, ones);
    const rect = cv.boundingRect(comp);
    findings.push({
      bbox: [x0 + rect.x, y0 + rect.y, rect.width, rect.height],
      confidence: score,
      polygons: maskToPolygons(comp, x0, y0, 1),
      areaPx: cv.countNonZero(comp),
      lengthPx: maskLength(comp),
    });
    comp.delete();
  }
  [gray, kernel, blackhat, mean, std, bw, ones, labels, stats, centroids].forEach((m) => m.delete());
  findings.sort((a, b) => b.confidence - a.confidence);
  return findings.slice(0, 20);
}

// ---------- 1) СПРАВЖНЯ МОДЕЛЬ (ONNX, YOLO-seg) ----------
let session = null;
const MODEL_SIZE = 640;   // розмір входу YOLO за замовчуванням

async function loadModel(bytes) {
  if (typeof ort === 'undefined') {
    importScripts('../../lib/ort/ort.min.js');
    ort.env.wasm.wasmPaths = new URL('../../lib/ort/', self.location).href;
    ort.env.wasm.numThreads = 1;   // без багатопотоковості — працює на звичайному локальному сервері
  }
  session = await ort.InferenceSession.create(bytes, { executionProviders: ['wasm'] });
  return { inputs: session.inputNames, outputs: session.outputNames };
}

// Зменшує фото до 640×640, зберігаючи пропорції; порожнє місце — сірим (114)
function letterbox(image) {
  const r = Math.min(MODEL_SIZE / image.height, MODEL_SIZE / image.width);
  const nw = Math.round(image.width * r), nh = Math.round(image.height * r);
  const left = Math.round((MODEL_SIZE - nw) / 2 - 0.1), top = Math.round((MODEL_SIZE - nh) / 2 - 0.1);
  const src = new OffscreenCanvas(image.width, image.height);
  src.getContext('2d').putImageData(image, 0, 0);
  const dst = new OffscreenCanvas(MODEL_SIZE, MODEL_SIZE);
  const g = dst.getContext('2d');
  g.fillStyle = 'rgb(114,114,114)';
  g.fillRect(0, 0, MODEL_SIZE, MODEL_SIZE);
  g.drawImage(src, left, top, nw, nh);
  const px = g.getImageData(0, 0, MODEL_SIZE, MODEL_SIZE).data;
  const plane = MODEL_SIZE * MODEL_SIZE;
  const input = new Float32Array(3 * plane);   // формат NCHW, RGB, 0..1
  for (let i = 0; i < plane; i++) {
    input[i] = px[i * 4] / 255;
    input[plane + i] = px[i * 4 + 1] / 255;
    input[2 * plane + i] = px[i * 4 + 2] / 255;
  }
  return { input, r, left, top, nw, nh };
}

// Прибирає дублікати: з рамок, що сильно перекриваються, лишає найвпевненішу
function nms(items, iouThr = 0.45) {
  const area = (b) => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
  const sorted = items.slice().sort((a, b) => b.score - a.score);
  const keep = [];
  for (const it of sorted) {
    const ok = keep.every((k) => {
      const ix = Math.max(0, Math.min(it.box[2], k.box[2]) - Math.max(it.box[0], k.box[0]));
      const iy = Math.max(0, Math.min(it.box[3], k.box[3]) - Math.max(it.box[1], k.box[1]));
      const inter = ix * iy;
      return inter / (area(it.box) + area(k.box) - inter + 1e-9) < iouThr;
    });
    if (ok) keep.push(it);
  }
  return keep;
}

async function modelPredict(image, confThr) {
  if (!session) throw new Error('AI-модель ще не завантажена');
  const lb = letterbox(image);
  const feeds = { [session.inputNames[0]]: new ort.Tensor('float32', lb.input, [1, 3, MODEL_SIZE, MODEL_SIZE]) };
  const out = await session.run(feeds);
  const pred = out[session.outputNames[0]];     // [1, A, B]
  const protoT = out[session.outputNames[1]];   // [1, nm, mh, mw]
  const [, nm, mh, mw] = protoT.dims;
  const protos = protoT.data;
  const [, A, B] = pred.dims;
  const P = pred.data;

  // --- розбираємо рамки (два формати Ultralytics) ---
  let items = [];
  if (B === 6 + nm && A <= 300) {
    // YOLO26 / end2end: x1, y1, x2, y2, впевненість, клас, коефіцієнти маски — по рядках
    for (let i = 0; i < A; i++) {
      const row = P.subarray(i * B, (i + 1) * B);
      if (row[4] >= confThr) items.push({ box: [row[0], row[1], row[2], row[3]], score: row[4], coef: row.slice(6, 6 + nm) });
    }
  } else {
    // YOLOv8/11: (4 + класи + nm) × N, по стовпчиках: cx, cy, w, h, впевненості класів..., коефіцієнти
    const rows = A, N = B, nCls = rows - 4 - nm;
    const at = (r, c) => P[r * N + c];
    for (let c = 0; c < N; c++) {
      let score = 0;
      for (let k = 0; k < nCls; k++) score = Math.max(score, at(4 + k, c));
      if (score < confThr) continue;
      const cx = at(0, c), cy = at(1, c), w = at(2, c), h = at(3, c);
      const coef = new Float32Array(nm);
      for (let k = 0; k < nm; k++) coef[k] = at(4 + nCls + k, c);
      items.push({ box: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], score, coef });
    }
    items = nms(items);
  }

  const findings = [];
  const plane = mh * mw;
  for (const it of items) {
    // --- маска: коефіцієнти × «прототипи» моделі, потім сигмоїда ---
    const small = new cv.Mat(mh, mw, cv.CV_32F);
    const sd = small.data32F;
    for (let p = 0; p < plane; p++) {
      let s = 0;
      for (let k = 0; k < nm; k++) s += it.coef[k] * protos[k * plane + p];
      sd[p] = 1 / (1 + Math.exp(-s));
    }
    const big = new cv.Mat();
    cv.resize(small, big, new cv.Size(MODEL_SIZE, MODEL_SIZE), 0, 0, cv.INTER_LINEAR);
    small.delete();
    // лишаємо маску лише всередині рамки і без сірих полів
    const [x1, y1, x2, y2] = it.box;
    const bx1 = Math.max(Math.floor(x1), lb.left), by1 = Math.max(Math.floor(y1), lb.top);
    const bx2 = Math.min(Math.ceil(x2), lb.left + lb.nw), by2 = Math.min(Math.ceil(y2), lb.top + lb.nh);
    if (bx2 <= bx1 || by2 <= by1) { big.delete(); continue; }
    const roi = big.roi(new cv.Rect(bx1, by1, bx2 - bx1, by2 - by1));
    const bin = new cv.Mat();
    cv.threshold(roi, bin, 0.5, 255, cv.THRESH_BINARY);
    bin.convertTo(bin, cv.CV_8U);
    roi.delete(); big.delete();
    const area = cv.countNonZero(bin);
    if (area === 0) { bin.delete(); continue; }
    const k = 1 / lb.r;   // з простору моделі — назад у координати кадру
    findings.push({
      bbox: [(bx1 - lb.left) * k, (by1 - lb.top) * k, (bx2 - bx1) * k, (by2 - by1) * k],
      confidence: it.score,
      polygons: maskToPolygons(bin, bx1 - lb.left, by1 - lb.top, k),
      areaPx: area * k * k,
      lengthPx: maskLength(bin) * k,
    });
    bin.delete();
  }
  findings.sort((a, b) => b.confidence - a.confidence);
  return findings;
}
