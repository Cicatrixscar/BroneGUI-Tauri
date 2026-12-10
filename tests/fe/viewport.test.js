import test from 'node:test';
import assert from 'node:assert/strict';

globalThis.window = { addEventListener: () => {}, removeEventListener: () => {} };

const { FaceState, clampViewportScale, clampViewportOffset } = await import('../../src/js/state.js');
const { Renderer, computeResponsiveViewBox, computeStageTransform } = await import('../../src/js/renderer.js');
const { ModeManager } = await import('../../src/js/mode.js');

function createMockSvg(clientWidth = 0, clientHeight = 0) {
  const elements = new Map();
  const makeEl = (id) => ({
    id,
    innerHTML: '',
    style: {},
    attributes: {},
    classList: { add() {}, remove() {}, contains: () => false },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k]; },
    removeAttribute(k) { delete this.attributes[k]; },
    hasAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k); },
  });
  const root = {
    clientWidth,
    clientHeight,
    attributes: {},
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k]; },
    querySelector(selector) {
      const clean = selector.replace('#', '');
      if (!elements.has(clean)) elements.set(clean, makeEl(clean));
      return elements.get(clean);
    },
  };
  return root;
}

test('computeResponsiveViewBox adapts cleanly to wider and narrower aspect ratios', () => {
  // 16:9 laptop / monitor (wider than 800x480)
  const wide169 = computeResponsiveViewBox(1920, 1080, 800, 480);
  assert.equal(wide169.height, 480);
  assert.ok(Math.abs(wide169.width - 853.333) < 0.01);
  assert.ok(Math.abs(wide169.x - (-26.667)) < 0.01);
  assert.equal(wide169.y, 0);

  // Old Brone display 15.5cm x 8.5cm
  const oldScreen = computeResponsiveViewBox(155, 85, 800, 480);
  assert.equal(oldScreen.height, 480);
  assert.ok(oldScreen.width > 875);
  assert.ok(oldScreen.x < -37);

  // New Brone curved display 17.5cm x 11cm (narrower than 800x480)
  const newScreen = computeResponsiveViewBox(175, 110, 800, 480);
  assert.equal(newScreen.width, 800);
  assert.ok(Math.abs(newScreen.height - 502.857) < 0.01);
  assert.equal(newScreen.x, 0);
  assert.ok(Math.abs(newScreen.y - (-11.429)) < 0.01);

  // Invalid dimensions fallback safely
  assert.deepEqual(computeResponsiveViewBox(0, 0, 800, 480), { x: 0, y: 0, width: 800, height: 480 });
});

test('computeStageTransform scales around face center and offsets smoothly', () => {
  assert.equal(computeStageTransform(800, 480, 1, 0, 0), '');
  assert.equal(
    computeStageTransform(800, 480, 0.85, 10, -20),
    'translate(410 220) scale(0.85) translate(-400 -240)'
  );
});

test('Renderer updates viewBox on resize, transforms #face-stage, and extends backside arms to screen edges', () => {
  const config = {
    canvas: { baseWidth: 800, baseHeight: 480 },
    colors: { line: '#000000' },
    backside: { asset: 'assets/BRONE_FACE_BACKSIDE.svg', x: 0, y: 0, w: 800, h: 480 },
    expressions: {
      idle: {
        eyeL: { asset: 'assets/MATA.svg', x: 115, y: 154, w: 129, h: 171 },
        eyeR: { asset: 'assets/MATA.svg', x: 556, y: 154, w: 129, h: 171 },
        mouth: { asset: 'assets/IDLE.svg', x: 259, y: 325, w: 282, h: 96 }
      }
    }
  };
  const svg = createMockSvg(1920, 1080);
  const state = new FaceState(config);
  const renderer = new Renderer(svg, state, null, config);

  assert.equal(svg.getAttribute('viewBox'), '-26.667 0.000 853.333 480.000');
  const backsideHtml = svg.querySelector('#layer-backside').innerHTML;
  assert.ok(backsideHtml.includes('backside-arm-ext'));
  assert.ok(backsideHtml.includes('x2="-9853.851"'));
  assert.ok(backsideHtml.includes('x2="10653.85"'));

  // Simulate resize to 17.5 x 11 cm aspect ratio
  svg.clientWidth = 1750;
  svg.clientHeight = 1100;
  renderer.updateViewport();
  assert.equal(svg.getAttribute('viewBox'), '0.000 -11.429 800.000 502.857');

  // Adjust scale & anchor position through state
  state.setViewport({ scale: 0.9, offsetX: 15, offsetY: -25 });
  assert.equal(
    svg.querySelector('#face-stage').getAttribute('transform'),
    'translate(415 215) scale(0.9) translate(-400 -240)'
  );

  // Center back automatically
  state.centerViewport();
  assert.equal(
    svg.querySelector('#face-stage').getAttribute('transform'),
    'translate(400 240) scale(0.9) translate(-400 -240)'
  );
});

test('FaceState clamps viewport scale/offset, supports H/V auto-center, and persists to localStorage', () => {
  const storage = new Map();
  globalThis.localStorage = {
    getItem: (k) => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, v),
  };

  const state = new FaceState({ canvas: { scale: 1.0, offsetX: 0, offsetY: 0 } });
  state.nudgeViewport(20, -35);
  state.adjustViewportScale(-0.1);
  assert.equal(state.viewportOffsetX, 20);
  assert.equal(state.viewportOffsetY, -35);
  assert.equal(state.viewportScale, 0.9);

  // Clamp bounds
  assert.equal(clampViewportScale(99), 1.5);
  assert.equal(clampViewportScale(0.1), 0.5);
  assert.equal(clampViewportOffset(999), 300);
  assert.equal(clampViewportOffset(-999), -300);

  // Individual H & V centering
  state.centerHorizontal();
  assert.equal(state.viewportOffsetX, 0);
  assert.equal(state.viewportOffsetY, -35);
  state.centerVertical();
  assert.equal(state.viewportOffsetY, 0);

  // Persistence survives reload
  state.setViewport({ scale: 0.88, offsetX: 12, offsetY: -18 });
  const reloaded = new FaceState({ canvas: { scale: 1.0, offsetX: 0, offsetY: 0 } });
  assert.equal(reloaded.viewportScale, 0.88);
  assert.equal(reloaded.viewportOffsetX, 12);
  assert.equal(reloaded.viewportOffsetY, -18);

  delete globalThis.localStorage;
});

test('ModeManager arrow keys, scale keys, H/V center, and Home reset work in dynamic & static modes', () => {
  const state = new FaceState({ canvas: { scale: 1.0, offsetX: 0, offsetY: 0 } });
  const manager = new ModeManager({}, {}, state);
  let notices = 0;
  manager.onViewportChange = () => { notices++; };

  const press = (key, extra = {}) => manager.handleKeyDown({
    key, preventDefault() {}, ...extra
  });

  press('ArrowUp');
  assert.equal(state.viewportOffsetY, -5);
  press('ArrowDown', { shiftKey: true });
  assert.equal(state.viewportOffsetY, -4);
  press('ArrowLeft');
  assert.equal(state.viewportOffsetX, -5);
  press('ArrowRight', { shiftKey: true });
  assert.equal(state.viewportOffsetX, -4);

  press('-');
  assert.equal(state.viewportScale, 0.98);
  press('=', { shiftKey: true });
  assert.equal(state.viewportScale, 0.99);

  // Separate H and V centering preserve the other axis and scale
  press('h');
  assert.equal(state.viewportOffsetX, 0);
  assert.equal(state.viewportOffsetY, -4);
  assert.equal(state.viewportScale, 0.99);

  press('V');
  assert.equal(state.viewportOffsetY, 0);
  assert.equal(state.viewportScale, 0.99);

  press('0');
  assert.equal(state.viewportScale, 1.0);

  // Home resets scale and position back to defaults
  press('ArrowUp');
  press('-');
  press('Home');
  assert.equal(state.viewportOffsetX, 0);
  assert.equal(state.viewportOffsetY, 0);
  assert.equal(state.viewportScale, 1.0);
  assert.equal(notices, 12);

  // Form field focus must not hijack arrow keys
  press('ArrowUp', { target: { tagName: 'SELECT' } });
  assert.equal(state.viewportOffsetY, 0);
});
