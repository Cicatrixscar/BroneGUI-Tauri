// State wajah: emosi aktif, intensitas, viseme, dan parameter render saat ini (F-05, F-08, F-16).

const VIEWPORT_STORAGE_KEY = 'brone_viewport_settings';
const VIEWPORT_SCALE_MIN = 0.5;
const VIEWPORT_SCALE_MAX = 1.5;
const VIEWPORT_OFFSET_MIN = -300;
const VIEWPORT_OFFSET_MAX = 300;

export function clampViewportScale(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 1.0;
  return Math.round(Math.max(VIEWPORT_SCALE_MIN, Math.min(VIEWPORT_SCALE_MAX, num)) * 100) / 100;
}

export function clampViewportOffset(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 0;
  return Math.round(Math.max(VIEWPORT_OFFSET_MIN, Math.min(VIEWPORT_OFFSET_MAX, num)));
}

function readSavedViewport() {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = localStorage.getItem(VIEWPORT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export class FaceState {
  constructor(config = {}) {
    this.config = config;
    this.emosi = 'idle';
    this.intensitas = 1.0;
    this.viseme = 'DIAM';
    this.gazeX = 0;
    this.gazeResetVersion = 0;
    this.onStateChange = null;
    this.listeners = [];

    const defaultScale = Number.isFinite(config.canvas?.scale) ? clampViewportScale(config.canvas.scale) : 1.0;
    const defaultOffsetX = Number.isFinite(config.canvas?.offsetX) ? clampViewportOffset(config.canvas.offsetX) : 0;
    const defaultOffsetY = Number.isFinite(config.canvas?.offsetY) ? clampViewportOffset(config.canvas.offsetY) : 0;
    this.viewportDefaults = { scale: defaultScale, offsetX: defaultOffsetX, offsetY: defaultOffsetY };

    const savedViewport = readSavedViewport();
    this.viewportScale = Number.isFinite(savedViewport?.scale)
      ? clampViewportScale(savedViewport.scale)
      : defaultScale;
    this.viewportOffsetX = Number.isFinite(savedViewport?.offsetX)
      ? clampViewportOffset(savedViewport.offsetX)
      : defaultOffsetX;
    this.viewportOffsetY = Number.isFinite(savedViewport?.offsetY)
      ? clampViewportOffset(savedViewport.offsetY)
      : defaultOffsetY;

    // Parameter dinamis yang diinterpolasi / dirender
    this.params = {
      eyeOpenness: 1.0,      // Faktor kedip (0 = tutup rapat, 1 = terbuka penuh)
      eyeSquint: 0.0,        // Sipit bawah (0.0 sampai 1.0)
      mouthOpenness: 1.0,    // Keterbukaan mulut netral (0 = tutup, 1 = netral)
      mouthCurvature: 0.0,   // Kelengkungan senyum (+1 senang, -1 sedih)
    };
  }

  saveViewport() {
    if (typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(VIEWPORT_STORAGE_KEY, JSON.stringify({
        scale: this.viewportScale,
        offsetX: this.viewportOffsetX,
        offsetY: this.viewportOffsetY,
      }));
    } catch {}
  }

  setViewport({ scale, offsetX, offsetY } = {}) {
    if (scale !== undefined) this.viewportScale = clampViewportScale(scale);
    if (offsetX !== undefined) this.viewportOffsetX = clampViewportOffset(offsetX);
    if (offsetY !== undefined) this.viewportOffsetY = clampViewportOffset(offsetY);
    this.saveViewport();
    this.notifyChange();
    return {
      scale: this.viewportScale,
      offsetX: this.viewportOffsetX,
      offsetY: this.viewportOffsetY,
    };
  }

  nudgeViewport(dx = 0, dy = 0) {
    return this.setViewport({
      offsetX: this.viewportOffsetX + dx,
      offsetY: this.viewportOffsetY + dy,
    });
  }

  adjustViewportScale(delta = 0) {
    return this.setViewport({
      scale: this.viewportScale + delta,
    });
  }

  setViewportScale(scale) {
    return this.setViewport({ scale });
  }

  centerHorizontal() {
    return this.setViewport({ offsetX: 0 });
  }

  centerVertical() {
    return this.setViewport({ offsetY: 0 });
  }

  centerViewport() {
    return this.setViewport({ offsetX: 0, offsetY: 0 });
  }

  resetViewport() {
    return this.setViewport({ ...this.viewportDefaults });
  }

  addListener(fn) {
    if (typeof fn === 'function' && !this.listeners.includes(fn)) {
      this.listeners.push(fn);
    }
  }

  removeListener(fn) {
    this.listeners = this.listeners.filter(l => l !== fn);
  }

  notifyChange() {
    if (typeof this.onStateChange === 'function') {
      try {
        this.onStateChange();
      } catch (err) {
        console.error('[FaceState] onStateChange error:', err);
      }
    }
    for (const listener of this.listeners) {
      try {
        listener(this);
      } catch (err) {
        console.error('[FaceState] Listener error:', err);
      }
    }
  }

  setBlinkFactor(factor) {
    this.params.eyeOpenness = factor;
  }

  setGaze(x) {
    if (!Number.isFinite(x)) return;
    const direction = this.config.gaze?.invertX === false ? 1 : -1;
    // CV bebas mengirim angka finite; pembatasan rentang dimiliki GUI.
    const target = Math.max(-1, Math.min(1, x)) * direction;
    if (this.gazeX === target) return;
    this.gazeX = target;
    this.notifyChange();
  }

  resetGaze() {
    this.gazeX = 0;
    this.gazeResetVersion++;
    this.notifyChange();
  }

  setEmotion(emosi, intensitas = 1.0) {
    this.emosi = emosi;
    this.intensitas = intensitas;
    this.notifyChange();
  }

  setViseme(viseme, morphMs = 100) {
    this.visemeMorphMs = morphMs;
    this.viseme = viseme;
    this.notifyChange();
  }

  resetToIdle() {
    this.emosi = 'idle';
    this.intensitas = 1.0;
    this.viseme = 'DIAM';
    this.params.eyeOpenness = 1.0;
    this.params.eyeSquint = 0.0;
    this.params.mouthOpenness = 1.0;
    this.params.mouthCurvature = 0.0;
    this.notifyChange();
  }
}
