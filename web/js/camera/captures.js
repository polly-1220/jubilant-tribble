// Збереження знімків: перевірка якості, пошук сектора за ArUco-мітками і запис у базу (IndexedDB).
// Однаково працює для знімка з камери, автознімка і фото, імпортованого з телефона.

import { getActiveSurveyId, newImageId, notifyChanged, saveImage } from '../store/db.js';
import { analyzeImage } from '../vision/opencv.js';
import { check } from '../vision/quality.js';
import { findSector } from '../vision/sector.js';

// Аналіз кадру (canvas) без збереження: якість + мітки + сектор
export async function analyzeCanvas(canvas) {
  const res = await analyzeImage(canvas);
  return {
    quality: check(res),
    markers: res.markers,
    sector: findSector(res.markers, canvas.width, canvas.height),
  };
}

function canvasToJpeg(canvas, quality = 0.92) {
  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
}

// Зберігає кадр як новий знімок. drone — останній вимір дрона або null.
export async function saveCapture(canvas, source, drone = null) {
  const { quality, sector } = await analyzeCanvas(canvas);
  const now = new Date();
  const image = {
    id: newImageId(now),
    surveyId: await getActiveSurveyId(),
    time: now.toISOString(),
    source,                                   // «кнопка», «авто» або «імпорт: назва.jpg»
    drone: drone ? { roll: drone.roll, pitch: drone.pitch, yaw: drone.yaw } : null,
    quality,
    sector,
    width: canvas.width,
    height: canvas.height,
    blob: await canvasToJpeg(canvas),
  };
  await saveImage(image);
  notifyChanged();
  return image;
}

// Імпорт фото з файлу (JPG/PNG). Повертає знімок або кидає помилку з текстом українською.
export async function importFile(file) {
  if (/\.hei[cf]$/i.test(file.name)) {
    throw new Error(`${file.name}: формат HEIC не підтримується. Збережи фото як JPEG ` +
      '(iPhone: Налаштування → Камера → Формати → «Найсумісніший»).');
  }
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch (e) {
    throw new Error(`${file.name}: не вдалося відкрити картинку (підходять JPG і PNG).`);
  }
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext('2d').drawImage(bitmap, 0, 0);
  bitmap.close();
  return saveCapture(canvas, `імпорт: ${file.name}`, null);
}
