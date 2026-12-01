// Фільтр якості кадру (як у Python-версії).
// Різкість — «дисперсія Лапласіана»: Лапласіан підсвічує краї. У різкому кадрі країв багато
// і вони контрастні — число велике; у розмитому краї «розмазані» — число маленьке.
// Яскравість — середнє значення сірого (0 = чорний, 255 = білий).
// Самі числа рахує OpenCV у фоновому потоці (vision/worker.js), а тут — рішення за порогами.

import { BRIGHTNESS_MAX_DEFAULT, BRIGHTNESS_MIN_DEFAULT, SHARPNESS_MIN_DEFAULT } from '../config.js';

// Пороги якості (змінюються повзунками в розділі «Зйомка»)
export const qualitySettings = {
  sharpnessMin: SHARPNESS_MIN_DEFAULT,
  brightnessMin: BRIGHTNESS_MIN_DEFAULT,
  brightnessMax: BRIGHTNESS_MAX_DEFAULT,
};

// Повертає {sharpness, brightness, ok, reasons} — reasons українською
export function check({ sharpness, brightness }, settings = qualitySettings) {
  const reasons = [];
  if (sharpness < settings.sharpnessMin) reasons.push('розмитий');
  if (brightness < settings.brightnessMin) reasons.push('затемний');
  if (brightness > settings.brightnessMax) reasons.push('пересвічений');
  return {
    sharpness: Math.round(sharpness * 10) / 10,
    brightness: Math.round(brightness * 10) / 10,
    ok: reasons.length === 0,
    reasons,
  };
}
