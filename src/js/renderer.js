// Renderer SVG berbasis DOM & anime.js sesuai F-01, F-04, F-09, dan F-15 (800x480).
import { MouthMorph } from './mouthMorph.js';
import { isGazeSuspended, measureGazeGeometry } from './gaze.js';

export function computeResponsiveViewBox(width, height, baseWidth = 800, baseHeight = 480) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { x: 0, y: 0, width: baseWidth, height: baseHeight };
  }
  const aspect = width / height;
  const baseAspect = baseWidth / baseHeight;
  if (aspect >= baseAspect) {
    const vbHeight = baseHeight;
    const vbWidth = baseHeight * aspect;
    return { x: (baseWidth - vbWidth) / 2, y: 0, width: vbWidth, height: vbHeight };
  }
  const vbWidth = baseWidth;
  const vbHeight = baseWidth / aspect;
  return { x: 0, y: (baseHeight - vbHeight) / 2, width: vbWidth, height: vbHeight };
}

export function computeStageTransform(baseWidth = 800, baseHeight = 480, scale = 1, offsetX = 0, offsetY = 0) {
  const s = Number.isFinite(scale) ? scale : 1;
  const ox = Number.isFinite(offsetX) ? offsetX : 0;
  const oy = Number.isFinite(offsetY) ? offsetY : 0;
  if (s === 1 && ox === 0 && oy === 0) return '';
  const cx = baseWidth / 2;
  const cy = baseHeight / 2;
  return `translate(${cx + ox} ${cy + oy}) scale(${s}) translate(${-cx} ${-cy})`;
}

export class Renderer {
  constructor(svgElement, state, blinkController, config) {
    this.svg = svgElement;
    this.state = state;
    this.blinkController = blinkController;
    this.config = config;

    this.baseWidth = config.canvas?.baseWidth ?? 800;
    this.baseHeight = config.canvas?.baseHeight ?? 480;
    this.gazeGeometry = measureGazeGeometry(config);
    this.gazeClosingAt = null;
    this.gazeClosingDuration = 0;

    // Elemen DOM SVG
    this.faceStage = this.svg.querySelector('#face-stage');
    this.backsideGroup = this.svg.querySelector('#layer-backside');
    this.blushL = this.svg.querySelector('#blush-l');
    this.blushR = this.svg.querySelector('#blush-r');
    this.mouthEl = this.svg.querySelector('#mouth');
    this.mouthLayer = this.svg.querySelector('#layer-mouth');
    this.mouthMorph = new MouthMorph(this.mouthLayer, this.mouthEl);
    this.shouldMorphMouth = () => true;
    this.eyeLWrap = this.svg.querySelector('#eye-l-wrap');
    this.eyeLayer = this.svg.querySelector('#layer-eyes');
    this.gazeCurrent = 0;
    this.gazeFrom = 0;
    this.gazeTarget = 0;
    this.gazeStartedAt = 0;
    this.gazeResetVersion = state?.gazeResetVersion ?? 0;
    this.eyeRWrap = this.svg.querySelector('#eye-r-wrap');
    this.eyeL = this.svg.querySelector('#eye-l');
    this.eyeR = this.svg.querySelector('#eye-r');
    this.tearLWrap = this.svg.querySelector('#tear-l-wrap');
    this.tearRWrap = this.svg.querySelector('#tear-r-wrap');
    this.tearLImages = [
      this.svg.querySelector('#tear-l-1'),
      this.svg.querySelector('#tear-l-2'),
    ];
    this.tearRImages = [
      this.svg.querySelector('#tear-r-1'),
      this.svg.querySelector('#tear-r-2'),
    ];
    this.effectSym = this.svg.querySelector('#effect-sym');

    // State render internal
    this.currentEmotion = null;
    this.targetEmotion = null;
    this.isTransitioning = false;
    this.transitionTimers = [];
    this.currentViseme = null;
    this.isBlinking = false;
    this.tearAnimation = null;
    this.effectAnimation = null;

    // Pastikan transform center SVG diinisialisasi
    if (this.mouthLayer) {
      this.mouthLayer.style.transformBox = 'fill-box';
      this.mouthLayer.style.transformOrigin = 'center';
    }
    if (this.eyeLWrap) {
      this.eyeLWrap.style.transformBox = 'fill-box';
      this.eyeLWrap.style.transformOrigin = 'center';
    }
    if (this.eyeRWrap) {
      this.eyeRWrap.style.transformBox = 'fill-box';
      this.eyeRWrap.style.transformOrigin = 'center';
    }

    this.initBackside();
    this.updateViewport();
    this.initAnimeAnimations();

    // Pantau perubahan ukuran layar/jendela agar gap ujung tepi selalu tertutup
    this._onResize = () => this.updateViewport();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', this._onResize);
    }
    if (typeof ResizeObserver === 'function' && this.svg && typeof this.svg.getBoundingClientRect === 'function') {
      try {
        this._resizeObserver = new ResizeObserver(this._onResize);
        this._resizeObserver.observe(this.svg);
      } catch {}
    }

    // Dengarkan perubahan state wajah
    if (this.state) {
      if (typeof this.state.addListener === 'function') {
        this.state.addListener(() => {
          this.updateViewport();
          this.applyState();
        });
      } else {
        this.state.onStateChange = () => {
          this.updateViewport();
          this.applyState();
        };
      }
    }

    this.render = this.render.bind(this);
  }

  updateViewport() {
    if (!this.svg) return;
    const rect = typeof this.svg.getBoundingClientRect === 'function'
      ? this.svg.getBoundingClientRect()
      : null;
    const width = (rect && rect.width > 0 ? rect.width : this.svg.clientWidth) || 0;
    const height = (rect && rect.height > 0 ? rect.height : this.svg.clientHeight) || 0;

    if (width > 0 && height > 0 && typeof this.svg.setAttribute === 'function') {
      const vb = computeResponsiveViewBox(width, height, this.baseWidth, this.baseHeight);
      const vbStr = `${vb.x.toFixed(3)} ${vb.y.toFixed(3)} ${vb.width.toFixed(3)} ${vb.height.toFixed(3)}`;
      if (this.svg.getAttribute('viewBox') !== vbStr) {
        this.svg.setAttribute('viewBox', vbStr);
      }
    }

    if (this.faceStage && typeof this.faceStage.setAttribute === 'function') {
      const scale = this.state?.viewportScale ?? 1;
      const offsetX = this.state?.viewportOffsetX ?? 0;
      const offsetY = this.state?.viewportOffsetY ?? 0;
      const transform = computeStageTransform(this.baseWidth, this.baseHeight, scale, offsetX, offsetY);
      if (transform) {
        if (this.faceStage.getAttribute('transform') !== transform) {
          this.faceStage.setAttribute('transform', transform);
        }
      } else if (this.faceStage.hasAttribute('transform')) {
        this.faceStage.removeAttribute('transform');
      }
    }
  }

  initBackside() {
    if (!this.backsideGroup) return;
    const b = this.config.backside;
    if (b && b.asset) {
      const lineColor = this.config.colors?.line ?? '#000000';
      const extendArms = b.extendArms !== false && String(b.asset).includes('BRONE_FACE_BACKSIDE');
      const armExt = extendArms
        ? `
        <line class="backside-arm-ext" x1="146.149" y1="99.3824" x2="-9853.851" y2="-1970.0893" stroke="${lineColor}" stroke-width="4.98" stroke-linecap="round" />
        <line class="backside-arm-ext" x1="653.85" y1="99.3824" x2="10653.85" y2="-1970.0974" stroke="${lineColor}" stroke-width="4.98" stroke-linecap="round" />`
        : '';
      this.backsideGroup.innerHTML = `
        <image href="${b.asset}" x="${b.x ?? 0}" y="${b.y ?? 0}" width="${b.w ?? 800}" height="${b.h ?? 480}" />${armExt}
      `;
    }
  }

  initAnimeAnimations() {
    // Animasi efek melayang (tanda seru / tanya)
    if (window.anime && this.effectSym) {
      this.effectAnimation = window.anime({
        targets: '#layer-effects',
        translateY: [-6, 6],
        duration: 900,
        direction: 'alternate',
        loop: true,
        easing: 'easeInOutSine',
        autoplay: false
      });
    }

    // Animasi aliran air mata (menangis): mengalir terus ke bawah (F-09)
    if (window.anime && this.tearLWrap && this.tearRWrap) {
      this.tearAnimation = window.anime({
        targets: [this.tearLWrap, this.tearRWrap],
        translateY: [0, 75],
        duration: 700,
        easing: 'linear',
        loop: true,
        autoplay: false
      });
    }
  }

  start() {
    this.applyState(true);
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(this.render);
    }
  }

  render(timestamp = performance.now()) {
    // Sinkronisasi state wajah jika ada perubahan
    this.applyState();
    this.updateGaze(timestamp);
    this.mouthMorph.update(timestamp);

    // Update controller kedip
    if (this.blinkController) {
      if (this.isTransitioning || this.currentEmotion === 'timeout') {
        // Jangan jalankan kedip acak saat sedang transisi ekspresi atau dalam ekspresi timeout
        this.blinkController.isBlinking = false;
        this.blinkController.nextBlinkTime = timestamp + this.blinkController.randomDelay();
      } else {
        const factor = this.blinkController.update(timestamp);
        this.state?.setBlinkFactor(factor);

        // Jika menggunakan anime.js untuk kedip
        if (this.blinkController.isBlinking && !this.isBlinking) {
          this.triggerBlinkAnimation();
        } else if (!this.blinkController.isBlinking && this.isBlinking) {
          this.isBlinking = false;
        }

        // Fallback jika anime.js tidak tersedia di runtime
        if (!window.anime && this.eyeLWrap && this.eyeRWrap) {
          const scaleY = Math.max(0.02, factor);
          this.eyeLWrap.style.transform = `scaleY(${scaleY})`;
          this.eyeRWrap.style.transform = `scaleY(${scaleY})`;
        }
      }
    }

    // Update putaran mata spiral khusus ekspresi timeout (berputar tanpa kedip acak)
    if (this.currentEmotion === 'timeout' && !this.isTransitioning) {
      const speed = 0.22; // ~79 deg/detik (~4.5 detik per rotasi 360)
      const angle = (timestamp * speed) % 360;
      const exprData = this.config.expressions?.timeout;
      const cxL = exprData?.eyeL?.cx ?? 177.76;
      const cyL = exprData?.eyeL?.cy ?? 214.88;
      const cxR = exprData?.eyeR?.cx ?? 622.24;
      const cyR = exprData?.eyeR?.cy ?? 208.04;

      if (this.eyeL) {
        this.eyeL.setAttribute('transform', `rotate(${angle.toFixed(2)} ${cxL} ${cyL})`);
      }
      if (this.eyeR) {
        this.eyeR.setAttribute('transform', `rotate(${(-angle).toFixed(2)} ${cxR} ${cyR})`);
      }
    } else if (this.currentEmotion !== 'timeout') {
      if (this.eyeL && this.eyeL.hasAttribute('transform')) {
        this.eyeL.removeAttribute('transform');
      }
      if (this.eyeR && this.eyeR.hasAttribute('transform')) {
        this.eyeR.removeAttribute('transform');
      }
    }

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(this.render);
    }
  }

  updateGaze(timestamp, ignoreSuspension = false) {
    if (!this.eyeLayer) return;
    const resetVersion = this.state?.gazeResetVersion ?? 0;
    const suspended = !ignoreSuspension && [this.currentEmotion, this.targetEmotion, this.state?.emosi]
      .some(isGazeSuspended);
    const closing = this.gazeClosingAt !== null;
    const pose = this.gazeGeometry.poses[this.renderedEyeEmotion];
    const maxOffsetX = this.gazeGeometry.valid && pose ? pose.maxOffsetX : 0;
    if ((!closing && suspended) || !this.gazeGeometry.valid || resetVersion !== this.gazeResetVersion) {
      this.gazeCurrent = this.gazeFrom = this.gazeTarget = 0;
      this.gazeStartedAt = timestamp;
      this.gazeResetVersion = resetVersion;
    }

    const duration = this.config.gaze?.durationMs;
    const durationMs = closing ? this.gazeClosingDuration :
      Number.isFinite(duration) && duration >= 0 ? duration : 150;
    const progress = durationMs === 0 ? 1 : Math.min(1, Math.max(0,
      (timestamp - this.gazeStartedAt) / durationMs));
    const eased = 1 - (1 - progress) ** 2;
    this.gazeCurrent = this.gazeFrom + (this.gazeTarget - this.gazeFrom) * eased;

    const requested = this.state?.gazeX;
    // Interpolasi di satuan SVG agar pergantian rentang tidak mengalikan posisi lama.
    const target = closing || suspended || !Number.isFinite(requested) ? 0 :
      Math.max(-1, Math.min(1, requested)) * maxOffsetX;
    if (target !== this.gazeTarget) {
      this.gazeFrom = this.gazeCurrent;
      this.gazeTarget = target;
      this.gazeStartedAt = timestamp;
    }
    if (durationMs === 0) this.gazeCurrent = target;
    const offset = Math.max(-maxOffsetX, Math.min(maxOffsetX, this.gazeCurrent));
    this.gazeCurrent = offset;
    const transform = `translate(${offset} 0)`;
    if (this.eyeLayer.getAttribute('transform') !== transform) this.eyeLayer.setAttribute('transform', transform);
  }

  triggerBlinkAnimation() {
    if (this.isTransitioning || this.currentEmotion === 'timeout') return;
    this.isBlinking = true;
    if (window.anime && this.eyeLWrap && this.eyeRWrap) {
      const duration = this.config.blink?.durationMs ?? 350;
      const half = duration / 2;

      window.anime({
        targets: ['#eye-l-wrap', '#eye-r-wrap'],
        scaleY: [
          { value: 0.04, duration: half, easing: 'easeInOutSine' },
          { value: 1.0, duration: half, easing: 'easeInOutSine' }
        ],
        complete: () => {
          this.isBlinking = false;
        }
      });
    }
  }

  applyState(force = false) {
    const emosi = this.state?.emosi || 'netral';
    const viseme = this.state?.viseme || 'DIAM';

    const emotionChanged = force || this.currentEmotion !== emosi;
    const visemeChanged = force || this.currentViseme !== viseme;

    if (force) {
      this.currentEmotion = emosi;
      this.targetEmotion = emosi;
      this.isTransitioning = false;
      this.updateEmotion(emosi);
      this.updateMouth(emosi, viseme);
      this.currentViseme = viseme;
      return;
    }

    if (emotionChanged) {
      if (this.targetEmotion !== emosi) {
        this.targetEmotion = emosi;
        this.transitionToEmotion(emosi);
      }
    } else if (!this.isTransitioning && visemeChanged) {
      this.updateMouth(emosi, viseme);
      this.currentViseme = viseme;
    }
    if (this.state?.visemeMode === 'streaming' && this.isTransitioning && visemeChanged) {
      this.updateMouth(emosi, viseme);
      this.currentViseme = viseme;
    }
  }

  setMouthToFlat() {
    this.mouthMorph.cancel();
    const flatMouthAsset = this.config.visemes?.REST || this.config.visemes?.P_B_M || 'assets/viseme/REST.svg';
    const flatMouthPos = this.config.visemePositions?.REST || this.config.visemePositions?.P_B_M || { x: 258.5, y: 366, w: 283, h: 20 };
    if (this.mouthEl) {
      this.mouthEl.setAttribute('href', flatMouthAsset);
      this.mouthEl.setAttribute('x', flatMouthPos.x);
      this.mouthEl.setAttribute('y', flatMouthPos.y);
      this.mouthEl.setAttribute('width', flatMouthPos.w);
      this.mouthEl.setAttribute('height', flatMouthPos.h);
      this.mouthEl.style.display = '';
    }
  }

  /**
   * Transisi pergantian ekspresi wajah:
   * 1. Mata berkedip menutup (scaleY -> 0.04) dan mulut merapat ke bentuk garis datar (P,B,M.svg).
   * 2. Pada titik tengah (mata tertutup & mulut datar), asset mata & mulut diganti ke ekspresi target.
   * 3. Ketika mata terbuka kembali, ekspresi baru sudah aktif sepenuhnya.
   */
  transitionToEmotion(targetEmotion) {
    // Ambil posisi sekarang sebelum penutupan; target CV tetap disimpan di FaceState.
    if (window.anime) {
      const now = performance.now();
      this.updateGaze(now, true);
      this.gazeFrom = this.gazeCurrent;
      this.gazeTarget = 0;
      this.gazeStartedAt = now;
      this.gazeClosingAt = now;
      this.gazeClosingDuration = Math.round((this.config.blink?.durationMs ?? 350) / 2);
    } else {
      this.gazeClosingAt = null;
    }
    const streamMouth = this.state?.visemeMode === 'streaming';
    if (!streamMouth) this.mouthMorph.cancel();
    if (!window.anime) {
      this.updateEmotion(targetEmotion);
      this.updateMouth(targetEmotion, this.state?.viseme || 'DIAM');
      this.currentEmotion = targetEmotion;
      this.isTransitioning = false;
      this.currentViseme = null;
      return;
    }

    this.isTransitioning = true;
    if (this.blinkController) {
      this.blinkController.isBlinking = false;
      this.blinkController.nextBlinkTime = performance.now() + 4000;
    }

    // Bersihkan timer dan animasi sebelumnya jika ada pergantian cepat
    if (this.transitionTimers) {
      this.transitionTimers.forEach(id => clearTimeout(id));
    }
    this.transitionTimers = [];

    window.anime.remove(['#eye-l-wrap', '#eye-r-wrap', '#layer-mouth']);

    const duration = this.config.blink?.durationMs ?? 350;
    const half = Math.round(duration / 2); // ~175ms

    // 1. Mata berkedip: menutup (0 -> half), lalu membuka kembali (half -> duration)
    window.anime({
      targets: ['#eye-l-wrap', '#eye-r-wrap'],
      scaleY: [
        { value: 0.04, duration: half, easing: 'easeInOutSine' },
        { value: 1.0, duration: half, easing: 'easeInOutSine' }
      ]
    });

    // 2. Mulut merapat ke garis datar saat mata menutup
    const tFlatten = Math.round(half * 0.6); // ~105ms
    if (!streamMouth) window.anime({
      targets: '#layer-mouth',
      scaleY: [
        { value: 0.08, duration: tFlatten, easing: 'easeInQuad' },
        { value: 1.0, duration: half - tFlatten, easing: 'easeOutQuad' }
      ],
      opacity: [
        { value: 0.7, duration: tFlatten, easing: 'easeInQuad' },
        { value: 1.0, duration: half - tFlatten, easing: 'easeOutQuad' }
      ]
    });

    // Pada t = tFlatten: Pasang asset mulut paling datar (P,B,M.svg)
    const timer1 = setTimeout(() => {
      if (!streamMouth) this.setMouthToFlat();
    }, tFlatten);
    this.transitionTimers.push(timer1);

    // 3. TITIK TENGAH (t = half, ~175ms): Mata tertutup rapat, mulut datar
    // Saat mata terpejam di dalam kedipan: Ganti mata & mulut ke ekspresi target!
    const timer2 = setTimeout(() => {
      // Semua pergantian aset terjadi di offset nol, sebelum profil baru dipakai.
      this.gazeClosingAt = null;
      this.gazeCurrent = this.gazeFrom = this.gazeTarget = 0;
      this.gazeStartedAt = performance.now();
      this.eyeLayer?.setAttribute('transform', 'translate(0 0)');
      // Bersihkan overlay emosi lama (air mata, blush, simbol) DULU sebelum update mata
      this.clearEmotionOverlays();

      // Ganti asset mata ke ekspresi target saat mata sedang tertutup rapat
      // (dipanggil SETELAH clearEmotionOverlays agar transform flipH tidak ikut terhapus)
      this.updateEyes(targetEmotion);

      // Ganti mulut ke ekspresi target
      if (!streamMouth) this.updateMouth(targetEmotion, 'DIAM');

      // Aktifkan overlay emosi baru (air mata, blush, simbol)
      this.updateEmotionOverlays(targetEmotion);

      // Mulut membuka bersamaan dengan mata membuka kembali (half -> duration)
      if (!streamMouth) window.anime({
        targets: '#layer-mouth',
        scaleY: [0.15, 1.0],
        opacity: [0.85, 1.0],
        duration: half,
        easing: 'easeOutQuad'
      });
    }, half);
    this.transitionTimers.push(timer2);

    // 4. SELESAI (t = duration, ~350ms): Mata terbuka penuh, ekspresi baru sudah aktif
    const timer3 = setTimeout(() => {
      this.currentEmotion = targetEmotion;
      this.isTransitioning = false;
      this.currentViseme = null;
      this.transitionTimers = [];

      if (this.eyeLWrap && this.eyeRWrap) {
        this.eyeLWrap.style.transform = '';
        this.eyeRWrap.style.transform = '';
      }
      if (this.mouthLayer) {
        this.mouthLayer.style.transform = '';
        this.mouthLayer.style.opacity = '';
      }
    }, duration);
    this.transitionTimers.push(timer3);
  }

  updateEyes(emosi) {
    const exprData = this.config.expressions?.[emosi] || this.config.expressions?.netral;
    if (!exprData) return;
    this.renderedEyeEmotion = this.config.expressions?.[emosi] ? emosi : 'netral';
    // Timeout berotasi: jangan potong spiral pada rectangle pose sebelum rotasi.
    for (const [wrap, clip] of [[this.eyeLWrap, 'eye-l-clip'], [this.eyeRWrap, 'eye-r-clip']]) {
      wrap?.setAttribute('clip-path', emosi === 'timeout' ? 'none' : `url(#${clip})`);
    }
    for (const [side, id] of [['eyeL', '#eye-l-bounds'], ['eyeR', '#eye-r-bounds']]) {
      const bounds = this.svg.querySelector(id);
      const eye = exprData[side];
      if (bounds && eye) {
        for (const [attr, key] of [['x', 'x'], ['y', 'y'], ['width', 'w'], ['height', 'h']]) {
          bounds.setAttribute(attr, eye[key]);
        }
      }
    }

    // 1. Update Mata Kiri
    if (this.eyeL && exprData.eyeL) {
      this.eyeL.setAttribute('href', exprData.eyeL.asset);
      this.eyeL.setAttribute('x', exprData.eyeL.x);
      this.eyeL.setAttribute('y', exprData.eyeL.y);
      this.eyeL.setAttribute('width', exprData.eyeL.w);
      this.eyeL.setAttribute('height', exprData.eyeL.h);
    }

    // 2. Update Mata Kanan
    if (this.eyeR && exprData.eyeR) {
      this.eyeR.setAttribute('href', exprData.eyeR.asset);
      this.eyeR.setAttribute('x', exprData.eyeR.x);
      this.eyeR.setAttribute('y', exprData.eyeR.y);
      this.eyeR.setAttribute('width', exprData.eyeR.w);
      this.eyeR.setAttribute('height', exprData.eyeR.h);
    }
  }

  clearEmotionOverlays() {
    // Hapus transform rotasi timeout dari elemen mata (bukan flip — flip ada di eyeRWrap CSS)
    if (this.eyeL?.hasAttribute('transform')) this.eyeL.removeAttribute('transform');
    if (this.eyeR?.hasAttribute('transform')) this.eyeR.removeAttribute('transform');

    if (this.blushL) this.blushL.style.display = 'none';
    if (this.blushR) this.blushR.style.display = 'none';

    if (this.tearLImages && this.tearRImages) {
      this.tearLImages.forEach(img => img && (img.style.display = 'none'));
      this.tearRImages.forEach(img => img && (img.style.display = 'none'));
      this.tearLWrap?.classList?.remove('anim-tear-flowing');
      this.tearRWrap?.classList?.remove('anim-tear-flowing');
      if (this.tearAnimation) {
        this.tearAnimation.pause();
        if (window.anime) {
          window.anime.set([this.tearLWrap, this.tearRWrap], { translateY: 0 });
        }
      }
    }

    if (this.effectSym) {
      this.effectSym.style.display = 'none';
      if (this.effectAnimation) {
        this.effectAnimation.pause();
      }
    }
  }

  updateEmotionOverlays(emosi) {
    const exprData = this.config.expressions?.[emosi] || this.config.expressions?.netral;
    if (!exprData) return;

    // 1. Update Blush Pipi (sangat_senang)
    if (this.blushL && this.blushR) {
      if (exprData.blushL && exprData.blushR) {
        this.blushL.setAttribute('href', exprData.blushL.asset);
        this.blushL.setAttribute('x', exprData.blushL.x);
        this.blushL.setAttribute('y', exprData.blushL.y);
        this.blushL.setAttribute('width', exprData.blushL.w);
        this.blushL.setAttribute('height', exprData.blushL.h);
        this.blushL.style.display = '';

        this.blushR.setAttribute('href', exprData.blushR.asset);
        this.blushR.setAttribute('x', exprData.blushR.x);
        this.blushR.setAttribute('y', exprData.blushR.y);
        this.blushR.setAttribute('width', exprData.blushR.w);
        this.blushR.setAttribute('height', exprData.blushR.h);
        this.blushR.style.display = '';

        if (window.anime) {
          window.anime({
            targets: '#layer-blush',
            opacity: [0, 1],
            duration: 350,
            easing: 'easeOutQuad'
          });
        }
      } else {
        this.blushL.style.display = 'none';
        this.blushR.style.display = 'none';
      }
    }

    // 2. Update Air Mata (menangis) — Mengalir ke bawah dari balik mata
    if (this.tearLImages && this.tearRImages) {
      if (exprData.tearL && exprData.tearR) {
        const step = 75;

        // Tampilkan 2 gambar tersusun vertikal per sisi (offset 75px sesuai ritme highlight bulir air)
        this.tearLImages.forEach((img, i) => {
          if (!img) return;
          img.setAttribute('href', exprData.tearL.asset);
          img.setAttribute('x', exprData.tearL.x);
          img.setAttribute('y', exprData.tearL.y - i * step);
          img.setAttribute('width', exprData.tearL.w);
          img.setAttribute('height', exprData.tearL.h);
          img.style.display = '';
        });

        this.tearRImages.forEach((img, i) => {
          if (!img) return;
          img.setAttribute('href', exprData.tearR.asset);
          img.setAttribute('x', exprData.tearR.x);
          img.setAttribute('y', exprData.tearR.y - i * step);
          img.setAttribute('width', exprData.tearR.w);
          img.setAttribute('height', exprData.tearR.h);
          img.style.display = '';
        });

        // Aktifkan animasi aliran CSS
        this.tearLWrap?.classList?.add('anim-tear-flowing');
        this.tearRWrap?.classList?.add('anim-tear-flowing');

        if (this.tearAnimation) {
          this.tearAnimation.restart();
          this.tearAnimation.play();
        }
      } else {
        this.tearLImages.forEach(img => img && (img.style.display = 'none'));
        this.tearRImages.forEach(img => img && (img.style.display = 'none'));
        this.tearLWrap?.classList?.remove('anim-tear-flowing');
        this.tearRWrap?.classList?.remove('anim-tear-flowing');
        if (this.tearAnimation) {
          this.tearAnimation.pause();
          if (window.anime) {
            window.anime.set([this.tearLWrap, this.tearRWrap], { translateY: 0 });
          }
        }
      }
    }

    // 3. Update Efek Overlay (tanda seru / tanda tanya)
    if (this.effectSym) {
      if (exprData.effect) {
        this.effectSym.setAttribute('href', exprData.effect.asset);
        this.effectSym.setAttribute('x', exprData.effect.x);
        this.effectSym.setAttribute('y', exprData.effect.y);
        this.effectSym.setAttribute('width', exprData.effect.w);
        this.effectSym.setAttribute('height', exprData.effect.h);
        this.effectSym.style.display = '';

        if (this.effectAnimation) {
          this.effectAnimation.restart();
          this.effectAnimation.play();
        }
      } else {
        this.effectSym.style.display = 'none';
        if (this.effectAnimation) {
          this.effectAnimation.pause();
        }
      }
    }
  }

  updateEmotion(emosi) {
    this.updateEyes(emosi);
    this.updateEmotionOverlays(emosi);
  }

  updateMouth(emosi, viseme) {
    if (!this.mouthEl) return;

    let asset = null;
    let x = 259;
    let y = 325;
    let w = 282;
    let h = 96;

    // 1. Jika viseme aktif selain DIAM, pakai mulut viseme
    if (viseme !== 'DIAM' && this.config.visemes?.[viseme]) {
      asset = this.config.visemes[viseme];
      const pos = this.config.visemePositions?.[viseme];
      if (pos) {
        x = pos.x;
        y = pos.y;
        w = pos.w;
        h = pos.h;
      }
    } else {
      // 2. Jika DIAM, gunakan mulut dari ekspresi aktif
      const exprData = this.config.expressions?.[emosi] || this.config.expressions?.netral;
      if (exprData?.mouth) {
        asset = exprData.mouth.asset;
        x = exprData.mouth.x;
        y = exprData.mouth.y;
        w = exprData.mouth.w;
        h = exprData.mouth.h;
      }
    }

    if (asset) {
      const morphing = this.mouthMorph.start(asset, { x, y, w, h },
        (!this.isTransitioning || this.state?.visemeMode === 'streaming') && this.shouldMorphMouth(), performance.now(), this.state.visemeMorphMs ?? 100);
      this.mouthEl.setAttribute('href', asset);
      this.mouthEl.setAttribute('x', x);
      this.mouthEl.setAttribute('y', y);
      this.mouthEl.setAttribute('width', w);
      this.mouthEl.setAttribute('height', h);
      this.mouthEl.style.display = morphing ? 'none' : '';
    } else {
      this.mouthMorph.cancel();
      this.mouthEl.style.display = 'none';
    }
  }
}
