// Усі налаштування в одному місці. Якщо треба щось змінити (поріг, частоту) — міняємо тут.

// Сектори макета: ArUco ID 0..8 -> назва сектора (A — верхній ряд)
export const SECTOR_NAMES = ['A1', 'A2', 'A3', 'B1', 'B2', 'B3', 'C1', 'C2', 'C3'];

// Стабільність дрона
export const GYRO_THRESHOLD_DEFAULT = 15;  // градусів за секунду — поріг «рівно»
export const STABLE_HOLD_SEC = 0.3;        // скільки часу треба бути нижче порогу
export const MSP_RATE_HZ = 20;             // скільки разів на секунду питаємо дрона
export const HISTORY_SEC = 10;             // скільки секунд показувати на графіках
export const RECONNECT_SEC = 2;            // через скільки секунд пробувати підключитися знову

// Автозйомка
export const AUTO_SHOT_AFTER_SEC = 1.0;    // «СТАБІЛЬНО» має тривати 1 с
export const AUTO_SHOT_MIN_INTERVAL = 2.0; // не частіше ніж раз на 2 с

// Фільтр якості кадру
export const SHARPNESS_MIN_DEFAULT = 100;  // дисперсія Лапласіана: менше — кадр розмитий
export const BRIGHTNESS_MIN_DEFAULT = 50;  // середня яскравість 0..255: менше — темно
export const BRIGHTNESS_MAX_DEFAULT = 210; // більше — пересвічено

// Кольори
export const COLORS = {
  ink: '#0F2A4A', muted: '#5E7391', blue: '#1E6BFF', line: '#D3DDEA',
  green: '#16B877', yellow: '#FFC83D', red: '#FF4D6D', grey: '#B4BFCC',
};
