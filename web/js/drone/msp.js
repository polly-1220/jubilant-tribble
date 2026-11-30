// Зв'язок з польотним контролером Betaflight по USB через протокол MSP (версія 1).
// У браузері USB-порт відкривається через Web Serial (так само робить Betaflight Configurator).
//
// Як влаштоване MSP-повідомлення (запит від комп'ютера до дрона):
//     '$' 'M' '<'  розмір  команда  [дані...]  контрольна_сума
// Відповідь від дрона виглядає так само, тільки замість '<' стоїть '>' (або '!', якщо
// дрон не знає такої команди). Контрольна сума = XOR розміру, команди і всіх байтів даних.
//
// Команди (номери з документації Betaflight; одиниці звірено з кодом Betaflight 4.5):
//     MSP_FC_VARIANT = 2   -> назва прошивки, для Betaflight це "BTFL"
//     MSP_FC_VERSION = 3   -> версія прошивки, напр. 4.5.3
//     MSP_RAW_IMU    = 102 -> акселерометр, гіроскоп, магнітометр (9 чисел int16)
//     MSP_ATTITUDE   = 108 -> крен і нахил (у десятих частках градуса), рискання (у градусах)

export const MSP_FC_VARIANT = 2;
export const MSP_FC_VERSION = 3;
export const MSP_RAW_IMU = 102;
export const MSP_ATTITUDE = 108;

// Гіроскоп по MSP приходить у «сирих» одиницях датчика. Для датчиків з діапазоном
// 2000 °/с одна одиниця = 2000 / 32768 ≈ 0,061 °/с.
const GYRO_DPS_PER_UNIT = 2000 / 32768;

// Ідентифікатор виробника мікросхем STM32 (на них працює плата дрона)
const STM32_VID = 0x0483;

export class DroneError extends Error {}   // помилка з текстом українською, для людини

// Розбирає потік байтів на MSP-відповіді. Байти можуть приходити шматками.
class MspParser {
  constructor(onFrame) {
    this.onFrame = onFrame;
    this.reset();
  }

  reset() {
    this.state = 0;        // на якому кроці розбору ми зараз
    this.payload = [];
  }

  push(bytes) {
    for (const b of bytes) this.step(b);
  }

  step(b) {
    switch (this.state) {
      case 0: if (b === 0x24) this.state = 1; break;                                // '$'
      case 1: this.state = b === 0x4d ? 2 : (b === 0x24 ? 1 : 0); break;             // 'M'
      case 2:                                                                        // '>' або '!'
        if (b === 0x3e || b === 0x21) { this.error = b === 0x21; this.state = 3; }
        else this.state = b === 0x24 ? 1 : 0;
        break;
      case 3: this.size = b; this.state = 4; break;
      case 4:
        this.cmd = b; this.payload = [];
        this.state = this.size > 0 ? 5 : 6;
        break;
      case 5:
        this.payload.push(b);
        if (this.payload.length === this.size) this.state = 6;
        break;
      case 6: {
        let check = this.size ^ this.cmd;
        for (const x of this.payload) check ^= x;
        if (check === b) {   // пошкоджені повідомлення просто пропускаємо
          this.onFrame({ cmd: this.cmd, error: this.error, data: new Uint8Array(this.payload) });
        }
        this.reset();
        break;
      }
    }
  }
}

export class MSPClient {
  constructor(port, timeoutMs = 300) {
    this.port = port;
    this.timeoutMs = timeoutMs;
    this.waiting = new Map();   // команда -> {resolve, reject, timer}
    this.parser = new MspParser((frame) => this.onFrame(frame));
  }

  // Дозволені раніше порти дрона (щоб не питати користувача щоразу)
  static async knownPorts() {
    if (!('serial' in navigator)) return [];
    const ports = await navigator.serial.getPorts();
    return ports.filter((p) => p.getInfo().usbVendorId === STM32_VID);
  }

  // Вікно вибору порту від браузера (працює лише після кліку на кнопку)
  static async askForPort() {
    if (!('serial' in navigator)) {
      throw new DroneError('Цей браузер не вміє працювати з USB-портом. Відкрий сайт у Google Chrome.');
    }
    try {
      return await navigator.serial.requestPort({ filters: [{ usbVendorId: STM32_VID }] });
    } catch (e) {
      throw new DroneError('Порт не вибрано. Натисни «Підключити» і вибери дрон у списку ' +
        '(зазвичай він називається «STM32» або «usbmodem»).');
    }
  }

  async open() {
    try {
      await this.port.open({ baudRate: 115200 });   // для USB швидкість не важлива, але вказати треба
    } catch (e) {
      throw new DroneError('Не вдалося відкрити порт дрона. Найчастіше він зайнятий Betaflight ' +
        'Configurator: натисни там «Disconnect» або закрий його вкладку, потім спробуй знову. ' +
        `(${e.message})`);
    }
    this.writer = this.port.writable.getWriter();
    this.reader = this.port.readable.getReader();
    this.readLoop();   // читаємо байти у фоні
  }

  async readLoop() {
    try {
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        if (value) this.parser.push(value);
      }
    } catch (e) {
      // Кабель від'єднали або порт закрили — повідомляємо всіх, хто чекає відповіді
      for (const w of this.waiting.values()) {
        clearTimeout(w.timer);
        w.reject(new DroneError('Зв\'язок з дроном обірвався. Перевір USB-кабель.'));
      }
      this.waiting.clear();
    }
  }

  onFrame(frame) {
    const w = this.waiting.get(frame.cmd);
    if (!w) return;            // це відповідь на запит, який ми вже не чекаємо
    this.waiting.delete(frame.cmd);
    clearTimeout(w.timer);
    if (frame.error) w.reject(new DroneError(`Дрон не підтримує команду MSP ${frame.cmd}.`));
    else w.resolve(frame.data);
  }

  async close() {
    for (const w of this.waiting.values()) clearTimeout(w.timer);
    this.waiting.clear();
    try { await this.reader?.cancel(); } catch (e) { /* уже закрито */ }
    try { this.reader?.releaseLock(); } catch (e) { /* уже звільнено */ }
    try { this.writer?.releaseLock(); } catch (e) { /* уже звільнено */ }
    try { await this.port.close(); } catch (e) { /* уже закрито */ }
  }

  // Надсилає команду і чекає відповідь (Promise з байтами відповіді)
  request(cmd, payload = []) {
    const size = payload.length;
    let check = size ^ cmd;
    for (const b of payload) check ^= b;
    const frame = new Uint8Array([0x24, 0x4d, 0x3c, size, cmd, ...payload, check]);   // "$M<"
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(cmd);
        reject(new DroneError(`Дрон не відповів на команду MSP ${cmd}.`));
      }, this.timeoutMs);
      this.waiting.set(cmd, { resolve, reject, timer });
      this.writer.write(frame).catch((e) => {
        clearTimeout(timer);
        this.waiting.delete(cmd);
        reject(new DroneError('Не вдалося надіслати команду дрону: ' + e.message));
      });
    });
  }

  // ---------- зручні функції ----------
  async readFcInfo() {
    const variant = new TextDecoder().decode((await this.request(MSP_FC_VARIANT)).slice(0, 4));
    const v = await this.request(MSP_FC_VERSION);
    return `${variant} ${v.length >= 3 ? `${v[0]}.${v[1]}.${v[2]}` : '?'}`;
  }

  // Кути в градусах. Крен і нахил приходять у десятих частках градуса — ділимо на 10.
  async readAttitude() {
    const d = await this.request(MSP_ATTITUDE);
    const v = new DataView(d.buffer);
    return { roll: v.getInt16(0, true) / 10, pitch: v.getInt16(2, true) / 10, yaw: v.getInt16(4, true) };
  }

  // Гіроскоп у градусах за секунду (числа 4, 5, 6 з дев'яти)
  async readGyro() {
    const d = await this.request(MSP_RAW_IMU);
    const v = new DataView(d.buffer);
    return [6, 8, 10].map((offset) => v.getInt16(offset, true) * GYRO_DPS_PER_UNIT);
  }
}
