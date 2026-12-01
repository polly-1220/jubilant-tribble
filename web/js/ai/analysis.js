// AI-аналіз знімка і перевірка людиною (як core/analysis.py у Python-версії).
//
// analyze(imageId):
//   1) запускає детектор (AI-модель або заглушку) у фоновому потоці;
//   2) записує знахідки в знімок (рамка, впевненість, контур маски, довжина, площа);
//   3) записує час аналізу в лог (для тестування).
// Кожна знахідка має статус: «очікує» → «підтверджено» або «відхилено» (вирішує людина).

import { getImage, getSetting, logTiming, notifyChanged, setSetting, updateImage } from '../store/db.js';
import { loadModel, runModel, runStub } from '../vision/opencv.js';

export const PENDING = 'очікує';
export const CONFIRMED = 'підтверджено';
export const REJECTED = 'відхилено';

// Кольори статусів (однакові по всьому сайту)
export const STATUS_COLORS = { [PENDING]: '#FFC83D', [CONFIRMED]: '#FF4D6D', [REJECTED]: '#B4BFCC' };

export const STUB_NAME = 'ЗАГЛУШКА (простий алгоритм пошуку темних ліній, не AI)';

// ---------- Яка модель працює ----------
// Файл AI-моделі (.onnx) людина вибирає сама; він зберігається в браузері.
let modelState = { loaded: false, name: null, error: null };
let modelLoading = null;

export function modelInfo() {
  return modelState;
}

async function ensureModel() {
  if (modelState.loaded) return true;
  if (!modelLoading) {
    modelLoading = (async () => {
      const saved = await getSetting('crackModel');   // {name, bytes}
      if (!saved) return false;
      try {
        await loadModel(saved.bytes.slice(0));       // копія: оригінал лишається в базі
        modelState = { loaded: true, name: `${saved.name} (YOLO-seg, ONNX)`, error: null };
        return true;
      } catch (e) {
        modelState = { loaded: false, name: null, error: `Модель «${saved.name}» не відкрилась: ${e.message}` };
        return false;
      } finally {
        modelLoading = null;
      }
    })();
  }
  return modelLoading;
}

// Людина вибрала файл моделі: перевіряємо, що він відкривається, і зберігаємо
export async function setModelFile(file) {
  const bytes = await file.arrayBuffer();
  await loadModel(bytes.slice(0));
  await setSetting('crackModel', { name: file.name, bytes });
  modelState = { loaded: true, name: `${file.name} (YOLO-seg, ONNX)`, error: null };
}

export async function removeModel() {
  await setSetting('crackModel', null);
  modelState = { loaded: false, name: null, error: null };
}

export async function hasSavedModel() {
  return !!(await getSetting('crackModel'));
}

// ---------- Аналіз ----------
export async function analyze(imageId, confThr = 0.25) {
  const image = await getImage(imageId);
  if (!image) throw new Error('Знімок не знайдено');
  const bitmap = await createImageBitmap(image.blob);
  const useModel = await ensureModel();
  const t0 = performance.now();
  const found = useModel ? await runModel(bitmap, confThr) : await runStub(bitmap, confThr);
  const ms = performance.now() - t0;
  bitmap.close();

  const findings = found.map((f, i) => ({
    n: i + 1,
    bbox: f.bbox.map((v) => Math.round(v)),
    confidence: Math.round(f.confidence * 1000) / 1000,
    areaPx: Math.round(f.areaPx),
    lengthPx: Math.round(f.lengthPx * 10) / 10,
    polygons: f.polygons.map((p) => p.map(([x, y]) => [Math.round(x), Math.round(y)])),
    status: PENDING,
    comment: '',
  }));
  await updateImage(imageId, (img) => {
    img.analysis = {
      time: new Date().toISOString(),
      model: useModel ? modelState.name : STUB_NAME,
      isStub: !useModel,
      confThreshold: confThr,
      ms: Math.round(ms * 10) / 10,
      findings,
    };
  });
  await logTiming('аналіз кадру', ms, imageId, `${useModel ? 'модель' : 'заглушка'}; знахідок: ${findings.length}`);
  notifyChanged();
}

// ---------- Перевірка людиною ----------
export async function setReview(imageId, n, { status, comment } = {}) {
  await updateImage(imageId, (img) => {
    const f = img.analysis?.findings.find((x) => x.n === n);
    if (!f) return;
    if (status !== undefined) { f.status = status; f.reviewedAt = new Date().toISOString(); }
    if (comment !== undefined) f.comment = comment;
  });
  notifyChanged();
}

// Скільки знахідок у кожному статусі
export function counts(image) {
  const res = { [PENDING]: 0, [CONFIRMED]: 0, [REJECTED]: 0 };
  for (const f of image.analysis?.findings || []) res[f.status]++;
  return res;
}

// ---------- Малювання ----------
// Розмічений знімок: маски кольором статусу, рамки і номери знахідок. Повертає <canvas>.
export async function renderAnnotated(image) {
  const bitmap = await createImageBitmap(image.blob);
  const c = document.createElement('canvas');
  c.width = bitmap.width;
  c.height = bitmap.height;
  const g = c.getContext('2d');
  g.drawImage(bitmap, 0, 0);
  bitmap.close();
  const findings = image.analysis?.findings || [];
  const thick = Math.max(2, Math.round(c.width / 500));
  g.save();
  g.globalAlpha = 0.55;
  for (const f of findings) {
    g.fillStyle = STATUS_COLORS[f.status];
    for (const poly of f.polygons) {
      g.beginPath();
      poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.fill();
    }
  }
  g.restore();
  const fontPx = Math.max(16, Math.round(c.width / 60));
  g.font = `700 ${fontPx}px Montserrat, sans-serif`;
  g.textBaseline = 'bottom';
  for (const f of findings) {
    const [x, y, w, h] = f.bbox;
    g.strokeStyle = STATUS_COLORS[f.status];
    g.lineWidth = thick;
    g.strokeRect(x, y, w, h);
    const label = `#${f.n} ${f.confidence.toFixed(2)}`;
    const tw = g.measureText(label).width;
    const ty = Math.max(y - 4, fontPx + 6);
    g.fillStyle = STATUS_COLORS[f.status];
    g.fillRect(x, ty - fontPx - 6, tw + 10, fontPx + 8);
    g.fillStyle = '#111111';
    g.fillText(label, x + 5, ty);
  }
  return c;
}

// Фрагмент навколо знахідки (приблизно 4:3) — для картки перевірки. Повертає <canvas>.
export function cropFinding(annotated, finding, pad = 40) {
  const W = annotated.width, H = annotated.height;
  const [x, y, w, h] = finding.bbox;
  let cw = w + 2 * pad, ch = h + 2 * pad;
  if (cw < ch * 4 / 3) cw = ch * 4 / 3; else ch = cw * 3 / 4;
  cw = Math.min(Math.round(cw), W);
  ch = Math.min(Math.round(ch), H);
  const x1 = Math.round(Math.min(Math.max(x + w / 2 - cw / 2, 0), W - cw));
  const y1 = Math.round(Math.min(Math.max(y + h / 2 - ch / 2, 0), H - ch));
  const c = document.createElement('canvas');
  c.width = cw;
  c.height = ch;
  c.getContext('2d').drawImage(annotated, x1, y1, cw, ch, 0, 0, cw, ch);
  return c;
}
