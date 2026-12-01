// Вебкамера в браузері (getUserMedia). Під час першого ввімкнення Chrome спитає дозвіл на камеру.

export class Camera {
  constructor(video) {
    this.video = video;     // <video>, у якому показуємо живе зображення
    this.stream = null;
    this.error = null;
  }

  get running() {
    return !!this.stream;
  }

  // Список камер (назви видно лише після першого дозволу)
  static async list() {
    if (!navigator.mediaDevices?.enumerateDevices) return [];
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput')
      .map((d, i) => ({ id: d.deviceId, label: d.label || `Камера ${i + 1}` }));
  }

  async start(deviceId) {
    this.stop();
    this.error = null;
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        video: {
          deviceId: deviceId ? { exact: deviceId } : undefined,
          width: { ideal: 1920 }, height: { ideal: 1080 },   // якнайбільше деталей для пошуку тріщин
        },
        audio: false,
      });
      this.video.srcObject = this.stream;
      await this.video.play();
    } catch (e) {
      this.stream = null;
      this.error = e.name === 'NotAllowedError'
        ? 'Chrome не має дозволу на камеру. Натисни значок камери в адресному рядку → «Дозволити», ' +
          'а якщо не допоможе: Системні параметри → Конфіденційність і безпека → Камера → увімкни Google Chrome.'
        : e.name === 'NotReadableError'
          ? 'Камера зайнята іншою програмою (наприклад, Zoom чи Python-версією ReBuildDrone). Закрий її і спробуй знову.'
          : 'Не вдалося ввімкнути камеру: ' + e.message;
    }
  }

  stop() {
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.srcObject = null;
  }

  // Поточний кадр у повному розмірі на <canvas> (або null, якщо камера ще не готова)
  grab() {
    const v = this.video;
    if (!this.running || !v.videoWidth) return null;
    const c = document.createElement('canvas');
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    return c;
  }
}
