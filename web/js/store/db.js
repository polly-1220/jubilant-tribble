// Сховище даних у браузері (IndexedDB) — працює без інтернету і без сервера.
// Що зберігаємо:
//   surveys  — обстеження («Макет школи, сторона А»): {id, name, notes, createdAt}
//   images   — знімки: {id, surveyId, time, source, drone, quality, sector, width, height, blob, analysis}
//   settings — дрібні налаштування, напр. яке обстеження вибране: {key, value}
//   timing   — лог часу роботи (для тестування): {id, time, kind, ms, imageId, note}
//   reports  — сформовані PDF-звіти: {id, surveyId, time, name, blob}
// Дані живуть у цьому браузері на цьому комп'ютері (Chrome → 127.0.0.1:8080).

const DB_NAME = 'rebuilddrone';
const DB_VERSION = 3;   // 2: лог часу (timing); 3: PDF-звіти (reports)
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('surveys')) db.createObjectStore('surveys', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('images')) {
        const images = db.createObjectStore('images', { keyPath: 'id' });
        images.createIndex('surveyId', 'surveyId');
      }
      if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings', { keyPath: 'key' });
      if (!db.objectStoreNames.contains('timing')) db.createObjectStore('timing', { keyPath: 'id', autoIncrement: true });
      if (!db.objectStoreNames.contains('reports')) db.createObjectStore('reports', { keyPath: 'id', autoIncrement: true });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(new Error('Не вдалося відкрити базу даних браузера: ' + req.error));
  });
  return dbPromise;
}

// Маленький помічник: одна дія з однією «шухлядою» (store)
async function run(storeName, mode, action) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const req = action(tx.objectStore(storeName));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
}

// ---------- Налаштування ----------
export async function getSetting(key) {
  const row = await run('settings', 'readonly', (s) => s.get(key));
  return row?.value;
}
export async function setSetting(key, value) {
  await run('settings', 'readwrite', (s) => s.put({ key, value }));
}

// ---------- Обстеження ----------
let firstSurvey = null;   // щоб «Перше обстеження» не створилося двічі, коли кілька частин сайту питають одночасно

export async function listSurveys() {
  const all = await run('surveys', 'readonly', (s) => s.getAll());
  if (all.length > 0) return all;
  // перший запуск — створюємо обстеження за замовчуванням (лише один раз)
  firstSurvey = firstSurvey || createSurvey('Перше обстеження');
  await firstSurvey;
  return run('surveys', 'readonly', (s) => s.getAll());
}

export async function createSurvey(name, notes = '') {
  const id = await run('surveys', 'readwrite', (s) =>
    s.add({ name: name.trim(), notes: notes.trim(), createdAt: new Date().toISOString() }));
  await setSetting('activeSurveyId', id);
  return id;
}

export async function getActiveSurveyId() {
  const surveys = await listSurveys();
  const id = await getSetting('activeSurveyId');
  return surveys.some((s) => s.id === id) ? id : surveys[0].id;
}

export async function setActiveSurveyId(id) {
  await setSetting('activeSurveyId', id);
}

// ---------- Знімки ----------
export async function saveImage(image) {
  await run('images', 'readwrite', (s) => s.put(image));
  return image.id;
}

export async function getImage(id) {
  return run('images', 'readonly', (s) => s.get(id));
}

// Знімки обстеження, новіші — першими
export async function listImages(surveyId) {
  const rows = await run('images', 'readonly', (s) => s.index('surveyId').getAll(surveyId));
  return rows.sort((a, b) => (a.time < b.time ? 1 : -1));
}

export async function countImages(surveyId) {
  return run('images', 'readonly', (s) => s.index('surveyId').count(surveyId));
}

// Змінити знімок: change(image) отримує запис і змінює його
export async function updateImage(id, change) {
  const image = await getImage(id);
  if (!image) return null;
  change(image);
  await saveImage(image);
  return image;
}

export async function deleteImage(id) {
  await run('images', 'readwrite', (s) => s.delete(id));
}

// Ідентифікатор знімка з часу: 20261201_143005_123 (як у Python-версії)
export function newImageId(date = new Date()) {
  const p = (n, w = 2) => String(n).padStart(w, '0');
  return `${date.getFullYear()}${p(date.getMonth() + 1)}${p(date.getDate())}_` +
    `${p(date.getHours())}${p(date.getMinutes())}${p(date.getSeconds())}_${p(date.getMilliseconds(), 3)}`;
}

// Повідомляємо всі частини сайту, що знімки змінилися (галерея перемалюється)
export function notifyChanged() {
  window.dispatchEvent(new CustomEvent('images-changed'));
}

// ---------- Лог часу (для тестування: скільки триває аналіз кадру, звіт) ----------
export async function logTiming(kind, ms, imageId = '', note = '') {
  await run('timing', 'readwrite', (s) => s.add({ time: new Date().toISOString(), kind, ms: Math.round(ms * 10) / 10, imageId, note }));
}

export async function listTiming() {
  return run('timing', 'readonly', (s) => s.getAll());
}

// ---------- PDF-звіти ----------
export async function saveReport(report) {
  return run('reports', 'readwrite', (s) => s.add(report));
}

export async function listReports() {
  const all = await run('reports', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => (a.time < b.time ? 1 : -1));
}

export async function deleteReport(id) {
  await run('reports', 'readwrite', (s) => s.delete(id));
}

export async function getSurvey(id) {
  return run('surveys', 'readonly', (s) => s.get(id));
}
