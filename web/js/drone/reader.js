// Постійно читає дрон 20 разів на секунду і зберігає останні дані та історію за 10 секунд.
// Якщо зв'язок обірвався — пробує підключитися знову кожні 2 секунди.
// Інші частини сайту (зйомка, інтерфейс) беруть звідси останній стан: droneReader.snapshot().

import { HISTORY_SEC, MSP_RATE_HZ, RECONNECT_SEC } from '../config.js';
import { DroneError, MSPClient } from './msp.js';
import { StabilityDetector } from './stability.js';

const now = () => performance.now() / 1000;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class DroneReader {
  constructor() {
    this.detector = new StabilityDetector();
    this.running = false;
    this.client = null;
    this.port = null;
    this.error = null;
    this.fcInfo = '';
    this.latest = null;
    this.history = [];
  }

  setThreshold(value) {
    this.detector.threshold = value;
  }

  // Запуск. askUser=true — показати вікно вибору порту (потрібно при першому підключенні)
  async start(askUser = true) {
    if (this.running) return;
    this.error = null;
    try {
      const known = await MSPClient.knownPorts();
      this.port = known[0] || (askUser ? await MSPClient.askForPort() : null);
      if (!this.port) throw new DroneError('Дрон не знайдено. Натисни «Підключити».');
    } catch (e) {
      this.error = e.message;
      return;
    }
    this.running = true;
    this.loop();
  }

  async stop() {
    this.running = false;
    await this.disconnect();
    this.latest = null;
    this.history = [];
    this.error = null;
  }

  async disconnect() {
    if (this.client) {
      await this.client.close();
      this.client = null;
    }
  }

  async loop() {
    const period = 1000 / MSP_RATE_HZ;
    while (this.running) {
      // ---------- підключення ----------
      if (!this.client) {
        try {
          this.client = new MSPClient(this.port);
          await this.client.open();
          await sleep(200);   // даємо платі мить «прокинутися»
          this.fcInfo = await this.client.readFcInfo();
          this.error = null;
          this.detector.reset();
        } catch (e) {
          this.error = e instanceof DroneError ? e.message : `Помилка зв'язку: ${e.message}`;
          await this.disconnect();
          await sleep(RECONNECT_SEC * 1000);   // повторна спроба через 2 с
          continue;
        }
      }
      // ---------- одне читання ----------
      const t0 = performance.now();
      try {
        const att = await this.client.readAttitude();
        const gyro = await this.client.readGyro();
        const t = now();
        const stable = this.detector.update(gyro, t);
        this.latest = {
          t, ...att, gx: gyro[0], gy: gyro[1], gz: gyro[2],
          stable, stableFor: this.detector.stableFor(t),
        };
        this.history.push(this.latest);
        while (this.history.length && t - this.history[0].t > HISTORY_SEC) this.history.shift();
        this.error = null;
      } catch (e) {
        this.error = e instanceof DroneError ? e.message : `Помилка зв'язку: ${e.message}`;
        this.latest = null;
        await this.disconnect();
        await sleep(RECONNECT_SEC * 1000);
        continue;
      }
      await sleep(Math.max(0, period - (performance.now() - t0)));
    }
  }

  // Знімок стану для інтерфейсу
  snapshot() {
    return {
      running: this.running, error: this.error, fcInfo: this.fcInfo,
      latest: this.latest, history: this.history,
    };
  }

  // Останній вимір (для автозйомки): null, якщо дрон не підключений
  latestSample() {
    return this.running && !this.error ? this.latest : null;
  }
}

// Один спільний «читач» на весь сайт
export const droneReader = new DroneReader();

// Кабель від'єднали — повідомимо в інтерфейсі (цикл сам спробує підключитися знову)
if ('serial' in navigator) {
  navigator.serial.addEventListener('disconnect', () => {
    if (droneReader.running) droneReader.error = 'Дрон від\'єднано. Підключи USB-кабель — програма спробує знову.';
  });
}
