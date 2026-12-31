import * as THREE from 'three';
import { createTextures } from './textures.js';
import { buildRoom } from './buildRoom.js';
import { drawMonitorScreen } from './monitorScreen.js';
import { DAY_PRESETS } from './dayCycle.js';
import { dateKey, formatLongDate } from '../lib/date.js';

const CAMERA_RATE = 4.2;

export class RoomWorld {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.callbacks = callbacks;
    this.reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#151b13');
    this.camera = new THREE.PerspectiveCamera(40, 1, 0.05, 64);

    this.textures = createTextures(this.renderer);
    this.room = buildRoom(this.scene, this.textures);
    this.pickables = this.room.pickables;
    this.phase = 'day';
    this.phaseExposure = DAY_PRESETS.day.exposure;

    this.raycaster = new THREE.Raycaster();
    this.ndc = new THREE.Vector2();
    this.pointer = { x: 0, y: 0 };
    this.pointerSmooth = { x: 0, y: 0 };
    this.hoverClient = { x: 0, y: 0 };
    this.hoverDirty = false;
    this.hover = null;
    this.pressed = null;
    this.pointerInside = false;
    this.pointerType = null;

    this.view = {
      focus: 'room',
      panelOpen: false,
      restMode: false,
      monitorOpen: false,
      inputEnabled: true,
    };

    this.tasks = [];
    this.todayKey = dateKey();
    this.ledger = { entries: [], currency: 'IDR', todayKey: this.todayKey };
    this.room.setLedger(this.ledger);

    this.lampOn = true;
    this.curtainsOpen = true;
    this.lampLevel = 1;
    this.curtainLevel = 1;
    this.restLevel = 0;
    this.monitorLevel = 0;

    this.width = 1;
    this.height = 1;
    this.pixelRatio = 0;

    this.current = {
      pos: new THREE.Vector3(),
      target: new THREE.Vector3(),
      fov: 40,
    };
    this.goal = {
      pos: new THREE.Vector3(),
      target: new THREE.Vector3(),
      fov: 40,
    };
    this.shift = { x: 0, y: 0 };
    this.goalShift = { x: 0, y: 0 };

    this.lastTime = performance.now();
    this.elapsed = 0;
    this.started = false;
    this.disposed = false;
    this.needsRender = true;
    this.raf = 0;

    this.handlePointerMove = this.handlePointerMove.bind(this);
    this.handlePointerDown = this.handlePointerDown.bind(this);
    this.handlePointerUp = this.handlePointerUp.bind(this);
    this.handlePointerCancel = this.handlePointerCancel.bind(this);
    this.handlePointerLeave = this.handlePointerLeave.bind(this);
    this.handleResize = this.handleResize.bind(this);
    this.animate = this.animate.bind(this);

    this.resize();
    this.snapCamera();
    this.refreshScreen();
    this.updateVisuals(0, 0);
    this.bindEvents();

    this.raf = window.requestAnimationFrame(this.animate);

    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (!this.disposed) {
          this.refreshScreen();
          this.needsRender = true;
        }
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Public controls
  // ---------------------------------------------------------------------------

  setTasks(tasks, todayKey) {
    this.tasks = Array.isArray(tasks) ? tasks : [];
    if (todayKey) this.todayKey = todayKey;
    this.refreshScreen();
  }

  setLedger(entries, currency, todayKey) {
    this.ledger = {
      entries: Array.isArray(entries) ? entries : [],
      currency: currency === 'USD' ? 'USD' : 'IDR',
      todayKey: todayKey || this.todayKey,
    };
    this.room.setLedger(this.ledger);
    this.needsRender = true;
  }

  setLamp(on) {
    this.lampOn = Boolean(on);
    this.needsRender = true;
  }

  setCurtains(open) {
    this.curtainsOpen = Boolean(open);
    this.needsRender = true;
  }

  setDayPhase(phase) {
    const next = DAY_PRESETS[phase] ? phase : 'day';
    if (next === this.phase) return;
    this.phase = next;
    this.room.setDayPhase(next);
    if (this.reducedMotion) this.room.update({ phase: next, snap: true });
    this.needsRender = true;
  }

  setView(next) {
    const merged = { ...this.view, ...next };
    const cameraChanged =
      merged.focus !== this.view.focus ||
      merged.panelOpen !== this.view.panelOpen ||
      merged.restMode !== this.view.restMode ||
      merged.monitorOpen !== this.view.monitorOpen;

    this.view = merged;
    if (!this.view.inputEnabled) this.setHover(null);

    if (cameraChanged) {
      this.hoverDirty = false;
      this.setHover(null);
      this.updateGoal();
      if (this.reducedMotion) {
        this.snapCamera();
        this.needsRender = true;
      }
    }
  }

  refreshScreen() {
    drawMonitorScreen(this.room.screen.canvas, {
      tasks: this.tasks,
      dateLabel: formatLongDate(this.todayKey),
    });
    this.room.screen.texture.needsUpdate = true;
    this.needsRender = true;
  }

  // ---------------------------------------------------------------------------
  // Camera
  // ---------------------------------------------------------------------------

  preset(kind) {
    const aspect = this.width / this.height;
    const compact = aspect < 0.9;

    if (kind === 'monitor') {
      if (compact) {
        return { pos: [0.35, 2.1, 6.4], target: [2.1, 1.36, -0.85], fov: 42 };
      }
      return { pos: [0.65, 1.62, 2.85], target: [2.12, 1.3, -0.5], fov: 31 };
    }

    if (kind === 'receipts') {
      if (compact) {
        return { pos: [1.1, 2.0, 2.3], target: [0.35, 2.06, -2.8], fov: 44 };
      }
      return { pos: [1.32, 1.95, 0.5], target: [0.46, 2.06, -2.8], fov: 35 };
    }

    if (kind === 'bed') {
      if (compact) {
        return { pos: [0.9, 1.85, 3.6], target: [-2.0, 0.82, 0.5], fov: 29 };
      }
      return { pos: [0.55, 1.62, 3.9], target: [-2.02, 0.84, 0.52], fov: 31 };
    }

    if (kind === 'rest') {
      if (compact) {
        return { pos: [0.55, 2.0, 5.4], target: [-1.95, 0.95, 0.42], fov: 39 };
      }
      return { pos: [0.3, 1.78, 4.7], target: [-0.6, 1.02, 0.0], fov: 40 };
    }

    if (aspect < 0.95) {
      return { pos: [0.25, 2.08, 7.8], target: [2.0, 1.24, -1.0], fov: 46 };
    }
    if (aspect < 1.15) {
      return { pos: [0.45, 2.15, 8.3], target: [0.15, 1.15, -0.7], fov: 47 };
    }
    if (aspect < 1.55) {
      return { pos: [0.45, 2.02, 7.4], target: [0.0, 1.08, -0.62], fov: 47 };
    }
    return { pos: [0.25, 2.0, 7.3], target: [-0.03, 1.04, -0.62], fov: 45.5 };
  }

  updateGoal() {
    const preset = this.preset(this.view.focus);
    this.goal.pos.set(...preset.pos);
    this.goal.target.set(...preset.target);
    this.goal.fov = preset.fov;

    let shiftX = 0;
    let shiftY = 0;
    if (this.view.panelOpen) {
      if (this.width >= 900) shiftX = 212;
      else shiftY = this.height * 0.25;
    } else if (this.view.restMode) {
      shiftY = Math.min(92, this.height * 0.085);
    }
    this.goalShift.x = shiftX;
    this.goalShift.y = shiftY;
  }

  applyCamera(dt, snap) {
    const k = snap ? 1 : 1 - Math.exp(-dt * CAMERA_RATE);
    this.current.pos.lerp(this.goal.pos, k);
    this.current.target.lerp(this.goal.target, k);
    this.current.fov += (this.goal.fov - this.current.fov) * k;
    this.shift.x += (this.goalShift.x - this.shift.x) * k;
    this.shift.y += (this.goalShift.y - this.shift.y) * k;

    const pointerK = snap ? 1 : 1 - Math.exp(-dt * 2.5);
    this.pointerSmooth.x += (this.pointer.x - this.pointerSmooth.x) * pointerK;
    this.pointerSmooth.y += (this.pointer.y - this.pointerSmooth.y) * pointerK;

    let amplitude = 0.045;
    if (this.view.focus !== 'room' || this.view.panelOpen) amplitude = 0.018;
    if (this.view.restMode) amplitude = 0.012;
    if (this.reducedMotion) amplitude = 0;

    this.camera.position.set(
      this.current.pos.x + this.pointerSmooth.x * amplitude,
      this.current.pos.y + this.pointerSmooth.y * amplitude * 0.55,
      this.current.pos.z,
    );
    this.camera.fov = this.current.fov;
    this.camera.aspect = this.width / this.height;
    this.camera.lookAt(this.current.target);

    const sx = this.shift.x;
    const sy = this.shift.y;
    if (sx > 0.3 || sy > 0.3) {
      this.camera.setViewOffset(
        this.width + 2 * sx,
        this.height + 2 * sy,
        2 * sx,
        2 * sy,
        this.width,
        this.height,
      );
      this.camera.aspect = this.width / this.height;
    } else {
      this.camera.clearViewOffset();
      this.camera.aspect = this.width / this.height;
    }
    this.camera.updateProjectionMatrix();
  }

  snapCamera() {
    this.current.pos.copy(this.goal.pos);
    this.current.target.copy(this.goal.target);
    this.current.fov = this.goal.fov;
    this.shift.x = this.goalShift.x;
    this.shift.y = this.goalShift.y;
    this.pointerSmooth.x = this.reducedMotion ? 0 : this.pointer.x;
    this.pointerSmooth.y = this.reducedMotion ? 0 : this.pointer.y;
    this.applyCamera(0, true);
  }

  updateVisuals(dt, time) {
    const snap = this.reducedMotion;
    const approach = (value, target, rate) =>
      snap ? target : value + (target - value) * (1 - Math.exp(-dt * rate));

    this.lampLevel = approach(this.lampLevel, this.lampOn ? 1 : 0, 5.5);
    this.curtainLevel = approach(this.curtainLevel, this.curtainsOpen ? 1 : 0, 3.4);
    this.restLevel = approach(this.restLevel, this.view.restMode ? 1 : 0, 2.8);
    this.monitorLevel = approach(this.monitorLevel, this.view.monitorOpen ? 1 : 0, 4.2);

    this.applyCamera(dt, snap);
    const phaseExposure = (DAY_PRESETS[this.phase] ?? DAY_PRESETS.day).exposure;
    this.phaseExposure = approach(this.phaseExposure, phaseExposure, 1.6);
    const sunMoved = this.room.update({
      time,
      dt,
      phase: this.phase,
      snap,
      lamp: this.lampLevel,
      curtainsOpen: this.curtainLevel,
      restDim: this.restLevel,
      monitorGlow: this.monitorLevel,
      motion: !this.reducedMotion,
    });
    if (sunMoved) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.toneMappingExposure = this.phaseExposure - this.restLevel * 0.13;
  }

  // ---------------------------------------------------------------------------
  // Sizing, input, picking
  // ---------------------------------------------------------------------------

  resize() {
    const width = Math.max(1, this.canvas.clientWidth || window.innerWidth);
    const height = Math.max(1, this.canvas.clientHeight || window.innerHeight);
    const pixelRatio = Math.min(window.devicePixelRatio || 1, width < 900 ? 1.75 : 2);
    if (width === this.width && height === this.height && pixelRatio === this.pixelRatio) return;

    this.width = width;
    this.height = height;
    this.pixelRatio = pixelRatio;
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height, false);
    this.updateGoal();

    if (this.started && this.reducedMotion) {
      this.snapCamera();
    }
    this.needsRender = true;
  }

  handleResize() {
    this.resize();
  }

  bindEvents() {
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    window.addEventListener('resize', this.handleResize);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.canvas);
  }

  handlePointerMove(event) {
    const nx = (event.clientX / window.innerWidth) * 2 - 1;
    const ny = -((event.clientY / window.innerHeight) * 2 - 1);
    this.pointer.x = Math.max(-1, Math.min(1, nx));
    this.pointer.y = Math.max(-1, Math.min(1, ny));

    if (event.pointerType === 'touch') return;
    this.pointerInside = true;
    this.pointerType = event.pointerType;
    this.hoverClient.x = event.clientX;
    this.hoverClient.y = event.clientY;
    this.hoverDirty = true;
  }

  handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    this.pressed = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    };
  }

  handlePointerUp(event) {
    const pressed = this.pressed;
    this.pressed = null;
    if (!pressed || pressed.pointerId !== event.pointerId) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!this.view.inputEnabled) return;

    const dx = event.clientX - pressed.x;
    const dy = event.clientY - pressed.y;
    if (Math.hypot(dx, dy) > 8) return;

    const action = this.pickAt(event.clientX, event.clientY);
    if (action) this.callbacks.onAction?.(action);
  }

  handlePointerCancel() {
    this.pressed = null;
  }

  handlePointerLeave() {
    this.pointerInside = false;
    this.pointerType = null;
    this.hoverDirty = false;
    this.pressed = null;
    this.setHover(null);
  }

  pickAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    this.ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.pickables, false);
    for (const hit of hits) {
      let node = hit.object;
      while (node && node !== this.scene) {
        if (node.userData.action) return node.userData.action;
        node = node.parent;
      }
      // The nearest solid surface had no action (wall, desk, chair, book).
      return null;
    }
    return null;
  }

  setHover(action) {
    const next = action || null;
    if (next === this.hover) return;
    this.hover = next;
    this.canvas.style.cursor = next ? 'pointer' : 'default';
    this.callbacks.onHover?.(next);
  }

  refreshHoverWhileMoving() {
    if (!this.view.inputEnabled || !this.pointerInside || this.pointerType === 'touch') return;
    const settling =
      this.current.pos.distanceToSquared(this.goal.pos) > 1e-5 ||
      Math.abs(this.current.fov - this.goal.fov) > 0.01 ||
      Math.abs(this.shift.x - this.goalShift.x) > 0.05 ||
      Math.abs(this.shift.y - this.goalShift.y) > 0.05 ||
      Math.abs(this.pointer.x - this.pointerSmooth.x) > 0.004 ||
      Math.abs(this.pointer.y - this.pointerSmooth.y) > 0.004;
    if (settling) this.hoverDirty = true;
  }

  processHover() {
    if (!this.hoverDirty) return;
    this.hoverDirty = false;
    if (!this.view.inputEnabled) {
      this.setHover(null);
      return;
    }
    const action = this.pickAt(this.hoverClient.x, this.hoverClient.y);
    this.setHover(action);
  }

  // ---------------------------------------------------------------------------
  // Render loop and teardown
  // ---------------------------------------------------------------------------

  animate() {
    if (this.disposed) return;
    this.raf = window.requestAnimationFrame(this.animate);

    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.1);
    this.lastTime = now;
    this.elapsed += dt;
    const time = this.elapsed;

    if (this.reducedMotion) {
      this.processHover();
      if (!this.needsRender) return;
      this.updateVisuals(0, 0);
      this.renderer.render(this.scene, this.camera);
      this.needsRender = false;
    } else {
      this.updateVisuals(dt, time);
      this.refreshHoverWhileMoving();
      this.processHover();
      this.renderer.render(this.scene, this.camera);
    }

    if (!this.started) {
      this.started = true;
      this.callbacks.onReady?.();
    }
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    window.cancelAnimationFrame(this.raf);

    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();

    this.scene.traverse((object) => {
      if (object.geometry) object.geometry.dispose();
      if (object.material) {
        const list = Array.isArray(object.material) ? object.material : [object.material];
        list.forEach((material) => material?.dispose());
      }
    });
    this.room.screen.texture.dispose();
    this.room.receiptTextures?.forEach((texture) => texture.dispose());
    this.textures.dispose();
    this.renderer.dispose();
  }
}
