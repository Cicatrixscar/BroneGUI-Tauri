// Titik masuk FE. Menghubungkan config, keymap, connector, state, blink, mode, panel, dan renderer.
import { initConnector } from './connector.js?v=timeout2';
import { FaceState } from './state.js?v=timeout2';
import { BlinkController } from './blink.js?v=timeout2';
import { Renderer } from './renderer.js?v=timeout2';
import { ModeManager } from './mode.js?v=timeout2';
import { ControlPanel, closeApplication, toggleFullscreen } from './panel.js?v=timeout2';

// Fallback konfigurasi default jika file config.json gagal dibaca (AC-14.2)
const DEFAULT_CONFIG = {
  canvas: {
    baseWidth: 800,
    baseHeight: 480,
    backgroundColor: '#CBD8E2'
  },
  colors: {
    background: '#CBD8E2',
    line: '#000000'
  },
  backside: {
    asset: 'assets/BRONE_FACE_BACKSIDE.svg',
    x: 0,
    y: 0,
    w: 800,
    h: 480
  },
  expressions: {
    idle: {
      eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171, cx: 179.5, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/IDLE.svg', x: 259, y: 325, w: 282, h: 96 }
    },
    happy: {
      eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171, cx: 179.5, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/HAPPIER.svg', x: 259, y: 286, w: 282, h: 155 }
    },
    happier: {
      eyeL: { asset: 'assets/HAPPIER EYE.svg', x: 106, y: 135, w: 123, h: 143, cx: 167.5, cy: 206.5 },
      eyeR: { asset: 'assets/HAPPIER EYE.svg', x: 575, y: 135, w: 123, h: 143, cx: 636.5, cy: 206.5 },
      blushL: { asset: 'assets/BLUSH.svg', x: 135, y: 271, w: 61, h: 36 },
      blushR: { asset: 'assets/BLUSH.svg', x: 604, y: 271, w: 61, h: 36 },
      mouth: { asset: 'assets/HAPPIER.svg', x: 259, y: 286, w: 282, h: 155 }
    },
    happier_transisi: {
      eyeL: { asset: 'assets/MATA HAPPIER TRANSITION.svg', x: 95.4, y: 159.3, w: 156, h: 153, cx: 173.4, cy: 235.8 },
      eyeR: { asset: 'assets/MATA HAPPIER TRANSITION KANAN.svg', x: 549, y: 159.3, w: 156, h: 153, cx: 627, cy: 235.8 },
      mouth: { asset: 'assets/HAPPIER.svg', x: 259, y: 286, w: 282, h: 155 }
    },
    sad: {
      eyeL: { asset: 'assets/SAD EYE LEFT.svg', x: 106, y: 147, w: 142, h: 156, cx: 177, cy: 225 },
      eyeR: { asset: 'assets/SAD EYE RIGHT.svg', x: 552, y: 147, w: 142, h: 156, cx: 623, cy: 225 },
      mouth: { asset: 'assets/SAD MOUTH.svg', x: 262, y: 298, w: 276, h: 86 }
    },
    cry: {
      eyeL: { asset: 'assets/CRY EYE LEFT.svg', x: 105, y: 147, w: 142, h: 145, cx: 176, cy: 219.5 },
      eyeR: { asset: 'assets/CRY EYE RIGHT.svg', x: 553, y: 147, w: 142, h: 145, cx: 624, cy: 219.5 },
      tearL: { asset: 'assets/DRIPPING TEARS.svg', x: 126, y: 242, w: 110, h: 273 },
      tearR: { asset: 'assets/DRIPPING TEARS RIGHT.svg', x: 564, y: 242, w: 110, h: 273 },
      mouth: { asset: 'assets/CRY MOUTH.svg', x: 262, y: 298, w: 276, h: 86 }
    },
    shock: {
      eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171, cx: 179.5, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/SHOCK.svg', x: 322, y: 303, w: 156, h: 148 },
      effect: { asset: 'assets/TANDA SERU.svg', x: 687, y: 52, w: 77, h: 88 }
    },
    confused: {
      eyeL: { asset: 'assets/LOAD EYE.svg', x: 103, y: 167, w: 142, h: 145, cx: 174, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/LOAD MOUTH.svg', x: 264.5, y: 338, w: 271, h: 52 },
      effect: { asset: 'assets/TANDA TANYA.svg', x: 700, y: 43, w: 60, h: 89 }
    },
    timeout: {
      eyeL: { asset: 'assets/TIMEOUT EYE LEFT.svg', x: 93.4, y: 130.65, w: 160, h: 162, cx: 177.76, cy: 214.88 },
      eyeR: { asset: 'assets/TIMEOUT EYE RIGHT.svg', x: 547.4, y: 130.65, w: 160, h: 162, cx: 622.24, cy: 208.04 },
      mouth: { asset: 'assets/TIMEOUT MOUTH.svg', x: 273.8, y: 355, w: 253, h: 45 }
    },
    netral: {
      eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171, cx: 179.5, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/IDLE.svg', x: 259, y: 325, w: 282, h: 96 }
    },
    senang: {
      eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171, cx: 179.5, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/HAPPIER.svg', x: 259, y: 286, w: 282, h: 155 }
    },
    sangat_senang: {
      eyeL: { asset: 'assets/HAPPIER EYE.svg', x: 106, y: 135, w: 123, h: 143, cx: 167.5, cy: 206.5 },
      eyeR: { asset: 'assets/HAPPIER EYE.svg', x: 575, y: 135, w: 123, h: 143, cx: 636.5, cy: 206.5 },
      blushL: { asset: 'assets/BLUSH.svg', x: 135, y: 271, w: 61, h: 36 },
      blushR: { asset: 'assets/BLUSH.svg', x: 604, y: 271, w: 61, h: 36 },
      mouth: { asset: 'assets/HAPPIER.svg', x: 259, y: 286, w: 282, h: 155 }
    },
    sangat_senang_transisi: {
      eyeL: { asset: 'assets/MATA HAPPIER TRANSITION.svg', x: 95.4, y: 159.3, w: 156, h: 153, cx: 173.4, cy: 235.8 },
      eyeR: { asset: 'assets/MATA HAPPIER TRANSITION KANAN.svg', x: 549, y: 159.3, w: 156, h: 153, cx: 627, cy: 235.8 },
      mouth: { asset: 'assets/HAPPIER.svg', x: 259, y: 286, w: 282, h: 155 }
    },
    sedih: {
      eyeL: { asset: 'assets/SAD EYE LEFT.svg', x: 106, y: 147, w: 142, h: 156, cx: 177, cy: 225 },
      eyeR: { asset: 'assets/SAD EYE RIGHT.svg', x: 552, y: 147, w: 142, h: 156, cx: 623, cy: 225 },
      mouth: { asset: 'assets/SAD MOUTH.svg', x: 262, y: 298, w: 276, h: 86 }
    },
    menangis: {
      eyeL: { asset: 'assets/CRY EYE LEFT.svg', x: 105, y: 147, w: 142, h: 145, cx: 176, cy: 219.5 },
      eyeR: { asset: 'assets/CRY EYE RIGHT.svg', x: 553, y: 147, w: 142, h: 145, cx: 624, cy: 219.5 },
      tearL: { asset: 'assets/DRIPPING TEARS.svg', x: 126, y: 242, w: 110, h: 273 },
      tearR: { asset: 'assets/DRIPPING TEARS RIGHT.svg', x: 564, y: 242, w: 110, h: 273 },
      mouth: { asset: 'assets/CRY MOUTH.svg', x: 262, y: 298, w: 276, h: 86 }
    },
    terkejut: {
      eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171, cx: 179.5, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/SHOCK.svg', x: 322, y: 303, w: 156, h: 148 },
      effect: { asset: 'assets/TANDA SERU.svg', x: 687, y: 52, w: 77, h: 88 }
    },
    berpikir: {
      eyeL: { asset: 'assets/LOAD EYE.svg', x: 103, y: 167, w: 142, h: 145, cx: 174, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/LOAD MOUTH.svg', x: 264.5, y: 338, w: 271, h: 52 },
      effect: { asset: 'assets/TANDA TANYA.svg', x: 700, y: 43, w: 60, h: 89 }
    },
    thinking: {
      eyeL: { asset: 'assets/LOAD EYE.svg', x: 103, y: 167, w: 142, h: 145, cx: 174, cy: 239.5 },
      eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171, cx: 620.5, cy: 239.5 },
      mouth: { asset: 'assets/LOAD MOUTH.svg', x: 264.5, y: 338, w: 271, h: 52 },
      effect: { asset: 'assets/TANDA TANYA.svg', x: 700, y: 43, w: 60, h: 89 }
    },
    timeout: {
      eyeL: { asset: 'assets/TIMEOUT EYE LEFT.svg', x: 93.4, y: 130.65, w: 160, h: 162, cx: 177.76, cy: 214.88 },
      eyeR: { asset: 'assets/TIMEOUT EYE RIGHT.svg', x: 547.4, y: 130.65, w: 160, h: 162, cx: 622.24, cy: 208.04 },
      mouth: { asset: 'assets/TIMEOUT MOUTH.svg', x: 273.8, y: 355, w: 253, h: 45 }
    }
  },
  visemes: {
    A: 'assets/viseme/A.svg',
    I: 'assets/viseme/I.svg',
    U: 'assets/viseme/U.svg',
    E: 'assets/viseme/E.svg',
    O: 'assets/viseme/O.svg',
    REST: 'assets/viseme/REST.svg',
    P_B_M: 'assets/viseme/REST.svg',
    TH: 'assets/viseme/TH.svg',
    N_L: 'assets/viseme/N,L.svg',
    T_D: 'assets/viseme/T,D.svg',
    F_V: 'assets/viseme/F,V.svg',
    K: 'assets/viseme/K.svg',
    C_J_SY: 'assets/viseme/C,J,S,Y.svg',
    S_Z: 'assets/viseme/S,Z.svg',
    R: 'assets/viseme/R.svg',
    I_G: 'assets/viseme/I.svg',
    DIAM: null
  },
  visemePositions: {
    A: { x: 288, y: 290, w: 224, h: 177 },
    I: { x: 255.5, y: 352, w: 289, h: 46 },
    U: { x: 356.5, y: 320, w: 87, h: 98 },
    E: { x: 258.5, y: 352, w: 283, h: 78 },
    O: { x: 326.5, y: 293, w: 147, h: 165 },
    REST: { x: 258.5, y: 366, w: 283, h: 20 },
    P_B_M: { x: 258.5, y: 366, w: 283, h: 20 },
    C_J_SY: { x: 346, y: 318, w: 108, h: 122 },
    F_V: { x: 258.5, y: 368, w: 283, h: 16 },
    I_G: { x: 255.5, y: 352, w: 289, h: 46 },
    K: { x: 289.5, y: 308, w: 221, h: 147 },
    N_L: { x: 258.5, y: 318, w: 283, h: 125 },
    R: { x: 277, y: 317, w: 246, h: 133 },
    S_Z: { x: 262.5, y: 364, w: 275, h: 64 },
    T_D: { x: 258.5, y: 318, w: 283, h: 125 },
    TH: { x: 262.5, y: 342, w: 275, h: 72 }
  },
  blink: {
    minIntervalMs: 3000,
    maxIntervalMs: 6000,
    durationMs: 350
  },
  gaze: {
    invertX: true,
    faceCornerRadius: 40,
    amplitudeRatio: 0.155,
    durationMs: 150
  },
  bicara: {
    fallbackMulutAktif: false,
    visemeMode: 'bawaan',
    streaming: { syllableMs: 150, bilabialMs: 45, extraVowelMs: 100, punctuationMs: 180, silenceTimeoutMs: 1200, watchdogMs: 10000, morphMs: 60, closureMorphMs: 25 },
    fallbackIntervalMs: 140,
    fallbackWatchdogMs: 10000,
    holdAfterSpeechMs: 5000
  },
  mode: {
    mode_statis_aktif: true,
    default_mode: 'dinamis'
  }
};

const DEFAULT_KEYMAP = {
  toggleMode: 'F2',
  togglePanel: 'F3',
  toggleVisemeMode: 'F4',
  expressions: {
    '1': 'idle',
    '2': 'confused',
    '3': 'sad',
    '4': 'cry',
    '5': 'shock',
    '6': 'happy',
    '7': 'happier',
    '8': 'timeout',
    '9': 'happier_transisi'
  },
  visemes: {
    'a': 'A',
    'i': 'I',
    'u': 'U',
    'e': 'E',
    'o': 'O',
    'r': 'REST',
    'd': 'DIAM'
  }
};

async function fetchJsonFirstAvailable(paths, fallback, name) {
  for (const path of paths) {
    try {
      const url = `${path}?t=${Date.now()}`;
      const res = await fetch(url, { cache: 'no-store' });
      if (res.ok) {
        const json = await res.json();
        console.info(`[${name}] Berhasil memuat dari ${path}`);
        return json;
      }
    } catch {
      // Coba path berikutnya
    }
  }
  console.warn(`[${name}] Gagal memuat file eksternal, memakai nilai default.`);
  return fallback;
}

async function initApp() {
  const baseConfig = await fetchJsonFirstAvailable(
    ['./config/config.json', '/config/config.json', '../config/config.json'],
    DEFAULT_CONFIG,
    'Config'
  );

  // Muat override konfigurasi lokal jika ada (config/config.local.json) untuk dev/testing lokal
  const localConfig = await fetchJsonFirstAvailable(
    ['./config/config.local.json', '/config/config.local.json', '../config/config.local.json'],
    null,
    'LocalConfig'
  );

  const config = localConfig
    ? {
        ...baseConfig,
        ...localConfig,
        canvas: { ...baseConfig.canvas, ...localConfig.canvas },
        gaze: { ...baseConfig.gaze, ...localConfig.gaze },
        bicara: {
          ...baseConfig.bicara,
          ...localConfig.bicara,
          streaming: { ...baseConfig.bicara?.streaming, ...localConfig.bicara?.streaming }
        },
        mode: {
          ...baseConfig.mode,
          ...localConfig.mode
        }
      }
    : baseConfig;

  const keymap = await fetchJsonFirstAvailable(
    ['./config/keymap.json', '/config/keymap.json', '../config/keymap.json'],
    DEFAULT_KEYMAP,
    'Keymap'
  );

  const faceSvg = document.getElementById('wajah');
  const state = new FaceState(config);
  const blink = new BlinkController(config.blink);
  const renderer = new Renderer(faceSvg, state, blink, config);

  const modeManager = new ModeManager(config, keymap, state);
  renderer.shouldMorphMouth = () => modeManager.isDynamic();
  const visemeController = initConnector(state, modeManager);
  const panel = new ControlPanel(state, modeManager, keymap, visemeController);
  modeManager.visemeController = visemeController;
  modeManager.onVisemeModeChange = mode => panel.showVisemeMode(mode);
  modeManager.onVisemeOffsetChange = offset => panel.showVisemeOffset(offset);
  modeManager.onViewportChange = () => panel.showViewportNotice();
  modeManager.panel = panel;
  modeManager.onModeChange = (mode) => {
    visemeController.stop();
    panel.setMode(mode);
  };

  await renderer.mouthMorph.load(config);
  renderer.start();

  // Pasang event listener kontrol jendela (tombol fullscreen & tutup pojok kanan atas)
  const winControls = document.getElementById('window-controls');
  const btnFs = document.getElementById('btn-fullscreen');
  if (btnFs) {
    btnFs.addEventListener('click', () => toggleFullscreen());
  }
  const btnClose = document.getElementById('btn-close-app');
  if (btnClose) {
    btnClose.addEventListener('click', () => closeApplication());
  }

  // Auto-hide kontrol jendela agar wajah robot tetap bersih 100%
  // Tombol hanya muncul jika kursor mouse atau sentuhan berada di 80px area atas layar
  let _controlsTimer = null;
  const showControlsTemporarily = () => {
    if (!winControls) return;
    winControls.classList.add('visible');
    clearTimeout(_controlsTimer);
    _controlsTimer = setTimeout(() => {
      winControls.classList.remove('visible');
    }, 2500);
  };

  window.addEventListener('mousemove', (e) => {
    if (e.clientY < 80) {
      showControlsTemporarily();
    }
  });

  window.addEventListener('touchstart', (e) => {
    if (e.touches?.[0]?.clientY < 80) {
      showControlsTemporarily();
    }
  }, { passive: true });

  // Shortcut keyboard: F11 untuk Layar Penuh/Jendela, Escape / Ctrl+Q untuk Tutup
  window.addEventListener('keydown', (e) => {
    if (e.key === 'F11') {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === 'Escape' || (e.ctrlKey && e.key.toLowerCase() === 'q')) {
      closeApplication();
    }
  });
}

window.addEventListener('DOMContentLoaded', initApp);
