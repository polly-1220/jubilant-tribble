/*
  Саморобний пульт для дрона «Чайка» — частина «ручки керування».

  Що робить ця програма (ESP32 + один джойстик):
    1) читає джойстик: вісь X, вісь Y і кнопку;
    2) перетворює положення джойстика в канали керування дроном;
    3) 250 разів на секунду відправляє ці канали протоколом CRSF на пін CRSF_TX_PIN —
       туди пізніше підключиться радіомодуль ExpressLRS (ELRS), який передасть їх дрону;
    4) показує все в «Моніторі порту» Arduino IDE (швидкість 115200), щоб перевірити без радіо.

  ВАЖЛИВО ДЛЯ БЕЗПЕКИ:
    - газ (канал 3) у цій версії ЗАВЖДИ мінімальний, а «ARM» (дозвіл моторів) ЗАВЖДИ вимкнений.
      Мотори з цим пультом не запустяться — це навмисно, поки в нас один джойстик.
    - перші перевірки з дроном робимо тільки ЗІ ЗНЯТИМИ ПРОПЕЛЕРАМИ.

  Підключення джойстика (модуль на кшталт KY-023) до ESP32 DevKit:
    джойстик GND  -> ESP32 GND
    джойстик +5V  -> ESP32 3V3   (саме 3,3 В! від 5 В ESP32 може зламатися)
    джойстик VRx  -> GPIO 34
    джойстик VRy  -> GPIO 35
    джойстик SW   -> GPIO 32
  Радіомодуль ELRS (коли з'явиться): його вхід CRSF -> GPIO 17, і спільний GND.
*/

// ---------------- Налаштування (тут можна міняти) ----------------
const int PIN_X = 34;          // вісь X джойстика
const int PIN_Y = 35;          // вісь Y джойстика
const int PIN_BUTTON = 32;     // кнопка джойстика (натиснути на стік)
const int CRSF_TX_PIN = 17;    // сюди піде сигнал для радіомодуля ELRS
const int CRSF_RX_PIN = 16;    // поки не використовується (зворотний зв'язок від модуля)
const long CRSF_BAUD = 400000; // швидкість CRSF; якщо модуль не розуміє — спробуй 420000

const bool INVERT_X = false;   // якщо крен працює навпаки — постав true
const bool INVERT_Y = true;    // у більшості джойстиків «від себе» = менше число, тому true
const int DEADBAND = 60;       // «мертва зона» біля центру (з 2048), щоб дрон не повзав сам

// Значення каналів CRSF: 172 = мінімум, 992 = центр, 1811 = максимум
const int CH_MIN = 172;
const int CH_MID = 992;
const int CH_MAX = 1811;

// ---------------- Змінні ----------------
HardwareSerial CrsfSerial(1);  // окремий апаратний порт для CRSF
int centerX = 2048, centerY = 2048;   // центр джойстика (визначимо при старті)
uint16_t channels[16];         // 16 каналів керування
unsigned long lastSend = 0, lastPrint = 0;

// Контрольна сума CRSF: CRC8 з поліномом 0xD5 (так вимагає протокол)
uint8_t crc8(const uint8_t *data, int len) {
  uint8_t crc = 0;
  for (int i = 0; i < len; i++) {
    crc ^= data[i];
    for (int b = 0; b < 8; b++) {
      crc = (crc & 0x80) ? (uint8_t)((crc << 1) ^ 0xD5) : (uint8_t)(crc << 1);
    }
  }
  return crc;
}

// Читаємо вісь кілька разів і беремо середнє — менше «тремтіння»
int readAxis(int pin) {
  long sum = 0;
  for (int i = 0; i < 8; i++) sum += analogRead(pin);
  return sum / 8;
}

// Сире значення джойстика (0..4095) -> канал CRSF (172..1811), з центром і мертвою зоною
uint16_t axisToChannel(int raw, int center, bool invert) {
  int d = raw - center;
  if (abs(d) < DEADBAND) d = 0;
  float k;
  if (d > 0) k = (float)(d - DEADBAND) / (4095 - center - DEADBAND);   // від 0 до 1
  else if (d < 0) k = (float)(d + DEADBAND) / (center - DEADBAND);     // від -1 до 0
  else k = 0;
  k = constrain(k, -1.0f, 1.0f);
  if (invert) k = -k;
  return (uint16_t)(CH_MID + k * (CH_MAX - CH_MID));
}

// Пакуємо 16 каналів по 11 біт у кадр CRSF і відправляємо
void sendCrsfChannels() {
  uint8_t frame[26];
  frame[0] = 0xC8;   // адреса: «польотний контролер / модуль»
  frame[1] = 24;     // довжина: тип (1) + дані (22) + контрольна сума (1)
  frame[2] = 0x16;   // тип кадру: RC_CHANNELS_PACKED (канали керування)
  // 16 каналів × 11 біт = 176 біт = 22 байти, молодші біти першими
  uint8_t *p = &frame[3];
  memset(p, 0, 22);
  uint32_t bitPos = 0;
  for (int ch = 0; ch < 16; ch++) {
    uint32_t v = channels[ch] & 0x07FF;
    for (int b = 0; b < 11; b++, bitPos++) {
      if (v & (1u << b)) p[bitPos / 8] |= (uint8_t)(1u << (bitPos % 8));
    }
  }
  frame[25] = crc8(&frame[2], 23);   // контрольна сума рахується з типу і даних
  CrsfSerial.write(frame, sizeof(frame));
}

void setup() {
  Serial.begin(115200);
  CrsfSerial.begin(CRSF_BAUD, SERIAL_8N1, CRSF_RX_PIN, CRSF_TX_PIN);
  analogReadResolution(12);                 // числа від 0 до 4095
  pinMode(PIN_BUTTON, INPUT_PULLUP);        // натиснута кнопка = LOW

  // Калібрування: при ввімкненні НЕ чіпай джойстик — запам'ятаємо його центр
  delay(300);
  centerX = readAxis(PIN_X);
  centerY = readAxis(PIN_Y);

  for (int i = 0; i < 16; i++) channels[i] = CH_MID;
  Serial.println();
  Serial.println("Пульт «Чайка»: старт. Центр джойстика X=" + String(centerX) + " Y=" + String(centerY));
  Serial.println("Газ і ARM заблоковані (безпечний режим).");
}

void loop() {
  unsigned long now = millis();

  // ---------- Читаємо джойстик ----------
  int rawX = readAxis(PIN_X);
  int rawY = readAxis(PIN_Y);
  bool button = digitalRead(PIN_BUTTON) == LOW;

  // ---------- Розкладаємо по каналах (порядок AETR, як у Betaflight за замовчуванням) ----------
  channels[0] = axisToChannel(rawX, centerX, INVERT_X);  // 1: крен (roll)   — вліво/вправо
  channels[1] = axisToChannel(rawY, centerY, INVERT_Y);  // 2: нахил (pitch) — вперед/назад
  channels[2] = CH_MIN;                                  // 3: газ — ЗАВЖДИ мінімум (безпека)
  channels[3] = CH_MID;                                  // 4: поворот (yaw) — поки по центру
  channels[4] = CH_MIN;                                  // 5: ARM — ЗАВЖДИ вимкнено (безпека)
  channels[5] = button ? CH_MAX : CH_MIN;                // 6: кнопка джойстика (для перевірки)

  // ---------- Відправляємо CRSF 250 разів на секунду ----------
  if (now - lastSend >= 4) {
    lastSend = now;
    sendCrsfChannels();
  }

  // ---------- Показуємо в «Моніторі порту» 10 разів на секунду ----------
  if (now - lastPrint >= 100) {
    lastPrint = now;
    Serial.print("X=");        Serial.print(rawX);
    Serial.print("  Y=");      Serial.print(rawY);
    Serial.print("  кнопка="); Serial.print(button ? "так" : "ні");
    Serial.print("  | крен="); Serial.print(channels[0]);
    Serial.print("  нахил=");  Serial.print(channels[1]);
    Serial.print("  газ=");    Serial.print(channels[2]);
    Serial.print("  ARM=");    Serial.println(channels[4] > CH_MID ? "увімк" : "вимк");
  }
}
