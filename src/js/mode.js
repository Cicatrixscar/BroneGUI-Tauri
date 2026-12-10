// Pemilihan dan perpindahan mode (F-16, F-18).

export class ModeManager {
  constructor(config = {}, keymap = {}, state = null, panel = null) {
    this.config = config.mode ?? {};
    this.keymap = keymap ?? {};
    this.state = state;
    this.panel = panel;

    this.currentMode = this.config.default_mode ?? 'dinamis'; // 'dinamis' | 'statis'
    this.staticModeAllowed = this.config.mode_statis_aktif !== false;

    this.onModeChange = null;
    this.visemeController = null;
    this.onVisemeModeChange = null;
    this.onVisemeOffsetChange = null;
    this.onViewportChange = null;
    this.handleKeyDown = this.handleKeyDown.bind(this);

    window.addEventListener('keydown', this.handleKeyDown);
  }

  isStatic() {
    return this.currentMode === 'statis';
  }

  isDynamic() {
    return this.currentMode === 'dinamis';
  }

  isLockedOut() {
    return false;
  }

  getLockoutRemainingSeconds() {
    return 0;
  }

  async verifyPassword(_inputPassword) {
    return { success: true };
  }

  async switchMode() {
    if (!this.staticModeAllowed && this.currentMode === 'dinamis') {
      console.warn('[Mode] Mode statis dinonaktifkan di konfigurasi (mode_statis_aktif: false).');
      return false;
    }

    const previousMode = this.currentMode;
    const targetMode = previousMode === 'dinamis' ? 'statis' : 'dinamis';

    this.currentMode = targetMode;
    this.state?.resetGaze?.();
    const timestamp = new Date().toISOString();
    console.info(`[${timestamp}] [Mode] Mode berganti dari ${previousMode} ke ${targetMode}`);

    // Jika kembali ke dinamis, reset wajah ke idle (AC-16.8, AC-18.3)
    if (targetMode === 'dinamis' && this.state) {
      this.state.resetToIdle();
    }

    if (this.onModeChange) {
      this.onModeChange(this.currentMode);
    }

    return true;
  }

  // Menangani input pesan dari connector (AC-17.4)
  handleIncomingMessage(message) {
    if (this.isStatic()) {
      console.info(`[Mode] Pesan ${message.tipe ?? 'unknown'} dibuang karena aplikasi dalam mode statis (AC-17.4).`);
      return false;
    }
    return true;
  }

  handleKeyDown(event) {
    const key = event.key;

    // F2: Langsung ganti mode (dinamis <-> statis) tanpa password
    const toggleModeKey = this.keymap.toggleMode ?? 'F2';
    if (key === toggleModeKey) {
      event.preventDefault();
      if (!this.staticModeAllowed && this.isDynamic()) {
        alert('Mode statis dinonaktifkan dalam konfigurasi (mode_statis_aktif: false).');
        return;
      }
      this.switchMode();
      return;
    }

    // F4 changes the dynamic mouth source without entering manual/static mode.
    if (this.isDynamic() && key === (this.keymap.toggleVisemeMode ?? 'F4')) {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      if (event.repeat || !this.visemeController) return;
      const sources = ['bawaan', 'streaming', 'fallback'];
      const next = sources[(sources.indexOf(this.visemeController.mode) + 1) % sources.length];
      this.visemeController.setMode(next);
      this.onVisemeModeChange?.(next);
      return;
    }

    // Live adjustment lead offset viseme ([ = kurangi 10ms, ] = tambah 10ms, \ = reset)
    const keyOffsetDown = this.keymap.visemeOffsetDown ?? '[';
    const keyOffsetUp = this.keymap.visemeOffsetUp ?? ']';
    const keyOffsetReset = this.keymap.visemeOffsetReset ?? '\\';

    if (key === keyOffsetDown || key === keyOffsetUp || key === keyOffsetReset) {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      if (!this.visemeController) return;

      let newOffset;
      if (key === keyOffsetDown) {
        newOffset = this.visemeController.adjustLeadOffset(-10);
      } else if (key === keyOffsetUp) {
        newOffset = this.visemeController.adjustLeadOffset(10);
      } else {
        newOffset = this.visemeController.resetLeadOffset();
      }
      this.onVisemeOffsetChange?.(newOffset);
      return;
    }

    // Live adjustment skala & anchor posisi wajah ala Canva (Arrow, - / = / 0, Home)
    const isFormField = ['INPUT', 'SELECT', 'TEXTAREA'].includes(event.target?.tagName);
    if (!isFormField && !event.altKey && !event.ctrlKey && !event.metaKey) {
      const nudgeStep = event.shiftKey ? 1 : 5;
      if (key === 'ArrowUp') {
        event.preventDefault();
        this.state?.nudgeViewport?.(0, -nudgeStep);
        this.onViewportChange?.(this.state);
        return;
      }
      if (key === 'ArrowDown') {
        event.preventDefault();
        this.state?.nudgeViewport?.(0, nudgeStep);
        this.onViewportChange?.(this.state);
        return;
      }
      if (key === 'ArrowLeft') {
        event.preventDefault();
        this.state?.nudgeViewport?.(-nudgeStep, 0);
        this.onViewportChange?.(this.state);
        return;
      }
      if (key === 'ArrowRight') {
        event.preventDefault();
        this.state?.nudgeViewport?.(nudgeStep, 0);
        this.onViewportChange?.(this.state);
        return;
      }

      const scaleStep = event.shiftKey ? 0.01 : 0.02;
      if (key === '-' || key === '_') {
        event.preventDefault();
        this.state?.adjustViewportScale?.(-scaleStep);
        this.onViewportChange?.(this.state);
        return;
      }
      if (key === '=' || key === '+') {
        event.preventDefault();
        this.state?.adjustViewportScale?.(scaleStep);
        this.onViewportChange?.(this.state);
        return;
      }
      if (key === '0') {
        event.preventDefault();
        this.state?.setViewportScale?.(1.0);
        this.onViewportChange?.(this.state);
        return;
      }
      const lower = key.toLowerCase();
      const keyCenterH = (this.keymap.viewportCenterH ?? 'h').toLowerCase();
      const keyCenterV = (this.keymap.viewportCenterV ?? 'v').toLowerCase();
      const keyReset = this.keymap.viewportReset ?? 'Home';
      if (lower === keyCenterH) {
        event.preventDefault();
        this.state?.centerHorizontal?.();
        this.onViewportChange?.(this.state);
        return;
      }
      if (lower === keyCenterV) {
        event.preventDefault();
        this.state?.centerVertical?.();
        this.onViewportChange?.(this.state);
        return;
      }
      if (key === keyReset) {
        event.preventDefault();
        this.state?.resetViewport?.();
        this.onViewportChange?.(this.state);
        return;
      }
    }

    // Mode dinamis tetap mengabaikan kontrol ekspresi/viseme manual.
    if (this.isDynamic()) {
      return;
    }

    // Tombol-tombol di mode statis (F-17):
    // F3: Toggle tampilan panel
    const togglePanelKey = this.keymap.togglePanel ?? 'F3';
    if (key === togglePanelKey) {
      event.preventDefault();
      if (this.panel) {
        this.panel.togglePanelVisibility();
      }
      return;
    }

    // Pilihan ekspresi: 1 sampai 7
    const exprMap = this.keymap.expressions ?? {};
    if (exprMap[key]) {
      event.preventDefault();
      const emotion = exprMap[key];
      if (this.state) {
        this.state.setEmotion(emotion);
        this.state.setViseme('DIAM');
      }
      return;
    }

    // Pilihan viseme: A, I, U, E, O, R (REST), D (DIAM)
    const visemeMap = this.keymap.visemes ?? {};
    const lowerKey = key.toLowerCase();
    const targetViseme = visemeMap[lowerKey] || (
      lowerKey === 'a' ? 'A' :
      lowerKey === 'i' ? 'I' :
      lowerKey === 'u' ? 'U' :
      lowerKey === 'e' ? 'E' :
      lowerKey === 'o' ? 'O' :
      (lowerKey === 'r' || lowerKey === 'p' || lowerKey === 'm' || lowerKey === 'b') ? 'REST' :
      (lowerKey === 'd' || lowerKey === 'g') ? 'DIAM' : null
    );
    if (targetViseme) {
      event.preventDefault();
      if (this.state) {
        this.state.setViseme(targetViseme);
      }
      return;
    }
  }

  destroy() {
    window.removeEventListener('keydown', this.handleKeyDown);
  }
}

