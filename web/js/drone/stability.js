// Детектор стабільності.
// Дрон «СТАБІЛЬНИЙ», якщо кутова швидкість (гіроскоп) по всіх трьох осях нижча за поріг
// безперервно протягом holdSec секунд (за замовчуванням 0,3 с).

import { GYRO_THRESHOLD_DEFAULT, STABLE_HOLD_SEC } from '../config.js';

export class StabilityDetector {
  constructor(threshold = GYRO_THRESHOLD_DEFAULT, holdSec = STABLE_HOLD_SEC) {
    this.threshold = threshold;   // градусів за секунду
    this.holdSec = holdSec;
    this.reset();
  }

  // gyro — три числа (°/с), t — поточний час у секундах. Повертає true, якщо «СТАБІЛЬНО».
  update(gyro, t) {
    const calm = gyro.every((g) => Math.abs(g) < this.threshold);
    if (calm) {
      if (this.calmSince === null) this.calmSince = t;
      this.stable = t - this.calmSince >= this.holdSec;
    } else {
      this.calmSince = null;
      this.stable = false;
    }
    return this.stable;
  }

  // Скільки секунд поспіль триває «СТАБІЛЬНО» (0, якщо зараз нестабільно)
  stableFor(t) {
    if (!this.stable || this.calmSince === null) return 0;
    return t - this.calmSince - this.holdSec;
  }

  reset() {
    this.calmSince = null;
    this.stable = false;
  }
}
