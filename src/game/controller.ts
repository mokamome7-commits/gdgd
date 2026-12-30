import {SoundEngine} from './audio';
import {
  applyPlayerDamage,
  calculateKillScore,
  circleOverlap,
  circleRectOverlap,
  clamp,
  computeDifficulty,
  damp,
  evaluateVictory,
  getBaseDamageMultiplier,
  getBoostDrainRate,
  getBoostRegenRate,
  getMaxPlayerHull,
  pickEnemyKind,
  shouldSpawnBoss,
  updateHordePressure,
} from './engineLogic';
import {renderGameFrame} from './renderer';
import {persistSaveData} from './storage';
import {
  BASE_BOMBS,
  ESCAPE_TARGET_METERS,
  MAX_BOMBS,
  MAX_WEAPON_TIER,
  type Bullet,
  type EndOutcome,
  type Enemy,
  type EnemyBullet,
  type EnemyKind,
  type FloatingText,
  type GameMode,
  type GamePhase,
  type Hazard,
  type HudSnapshot,
  type Particle,
  type Pickup,
  type PickupKind,
  type PlayerState,
  type SaveData,
} from './types';

const BULLET_POOL_SIZE = 140;
const ENEMY_BULLET_POOL_SIZE = 90;
const PARTICLE_POOL_SIZE = 240;
const FLOAT_TEXT_POOL_SIZE = 28;

export interface GameControllerCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSaveUpdate: (save: SaveData) => void;
}

export class GameController {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: GameControllerCallbacks;
  private sound = new SoundEngine();
  private resizeObserver: ResizeObserver | null = null;
  private rafId: number | null = null;
  private lastTimestamp = 0;

  private width = 1280;
  private height = 720;
  private roadLeft = 240;
  private roadRight = 1040;
  private dpr = 1;

  private save: SaveData;
  private phase: GamePhase = 'title';
  private mode: GameMode = 'escape';
  private outcome: EndOutcome = null;

  private time = 0;
  private elapsedSec = 0;
  private scrollOffset = 0;
  private distance = 0;
  private score = 0;
  private kills = 0;
  private combo = 0;
  private comboTimer = 0;
  private runScrap = 0;
  private damageTaken = 0;
  private hordeThreat = 0.14;
  private recentKillTimer = 0;
  private nextBossDistance = 1000;
  private hitstopTimer = 0;
  private defeatDelayTimer = 0;
  private trauma = 0;
  private damageVignette = 0;
  private alertText = '';
  private alertTimer = 0;
  private spawnTimer = 0.8;
  private hazardTimer = 4.2;
  private entityIdCounter = 1;
  private lastHudEmit = 0;

  private player: PlayerState;
  private bullets: Bullet[] = [];
  private enemyBullets: EnemyBullet[] = [];
  private enemies: Enemy[] = [];
  private pickups: Pickup[] = [];
  private hazards: Hazard[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private contrails: Array<{x: number; y: number; life: number; maxLife: number; width: number}> = [];
  private embers: Array<{x: number; y: number; speed: number; size: number; drift: number; alpha: number}> = [];
  private clouds: Array<{x: number; y: number; r: number; speed: number; alpha: number}> = [];

  // Input state
  private keys = new Set<string>();
  private pointerActive = false;
  private pointerId: number | null = null;
  private pointerTargetX = 640;
  private pointerTargetY = 500;
  private boostPressedTouch = false;

  constructor(
    canvas: HTMLCanvasElement,
    initialSave: SaveData,
    callbacks: GameControllerCallbacks,
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('2D canvas context unavailable');
    }
    this.ctx = context;
    this.save = {...initialSave, upgrades: {...initialSave.upgrades}};
    this.sound.setMuted(this.save.muted);
    this.callbacks = callbacks;

    this.initPools();
    this.player = this.createInitialPlayer();
    this.handleResize();
    this.initAmbientEffects();
    this.bindEvents();
    this.setPhase('title');
    this.emitHud(true);

    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private initPools(): void {
    this.bullets = Array.from({length: BULLET_POOL_SIZE}, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      damage: 1,
      radius: 4,
      kind: 'vulcan',
      life: 0,
    }));
    this.enemyBullets = Array.from({length: ENEMY_BULLET_POOL_SIZE}, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 6,
      life: 0,
      color: '#a7e04a',
    }));
    this.particles = Array.from({length: PARTICLE_POOL_SIZE}, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 4,
      life: 0,
      maxLife: 1,
      color: '#fff',
      alpha: 1,
      drag: 0.94,
      grow: 0,
      kind: 'spark',
    }));
    this.floatingTexts = Array.from({length: FLOAT_TEXT_POOL_SIZE}, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -40,
      text: '',
      color: '#fff',
      life: 0,
      maxLife: 0.8,
      scale: 1,
    }));
  }

  private initAmbientEffects(): void {
    this.embers = Array.from({length: 26}, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      speed: 40 + Math.random() * 75,
      size: 1.2 + Math.random() * 2.2,
      drift: -18 + Math.random() * 36,
      alpha: 0.25 + Math.random() * 0.45,
    }));
    this.clouds = Array.from({length: 4}, (_, i) => ({
      x: Math.random() * this.width,
      y: (i / 4) * this.height,
      r: 90 + Math.random() * 80,
      speed: 90 + Math.random() * 55,
      alpha: 0.08 + Math.random() * 0.08,
    }));
  }

  private createInitialPlayer(): PlayerState {
    const maxHp = getMaxPlayerHull(this.save.upgrades);
    return {
      x: this.width * 0.5,
      y: this.height * 0.72,
      vx: 0,
      vy: 0,
      bank: 0,
      radius: 17,
      hp: maxHp,
      maxHp,
      shield: false,
      invulnTimer: 0.8,
      flashTimer: 0,
      fireCooldown: 0.1,
      weaponTier: 1,
      overdriveTimer: 0,
      boostEnergy: 100,
      boostDisplayEnergy: 100,
      boosting: false,
      boostCooldown: 0,
      boostTrailTimer: 0,
      bombs: BASE_BOMBS,
      empWaveRadius: 0,
      empWaveAlpha: 0,
      recoil: 0,
      muzzleFlash: 0,
    };
  }

  private setPhase(phase: GamePhase): void {
    this.phase = phase;
    if (typeof document !== 'undefined') {
      document.body.dataset.state = phase;
    }
  }

  updateSave(nextSave: SaveData): void {
    this.save = {...nextSave, upgrades: {...nextSave.upgrades}};
    this.sound.setMuted(this.save.muted);
    if (this.phase === 'title') {
      this.player.maxHp = getMaxPlayerHull(this.save.upgrades);
      this.player.hp = this.player.maxHp;
    }
    this.emitHud(true);
  }

  setMode(mode: GameMode): void {
    this.mode = mode;
    this.emitHud(true);
  }

  startGame(mode?: GameMode): void {
    if (mode) this.mode = mode;
    this.sound.unlock();
    this.clearInputs();
    this.outcome = null;
    this.elapsedSec = 0;
    this.distance = 0;
    this.score = 0;
    this.kills = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.runScrap = 0;
    this.damageTaken = 0;
    this.hordeThreat = 0.14;
    this.recentKillTimer = 0;
    this.nextBossDistance = 1000;
    this.hitstopTimer = 0;
    this.defeatDelayTimer = 0;
    this.trauma = 0;
    this.damageVignette = 0;
    this.alertText = this.mode === 'escape' ? '安全圏まで 3,000m — 離脱開始！' : 'エンドレス脱出開始！';
    this.alertTimer = 2.6;
    this.spawnTimer = 1.05;
    this.hazardTimer = 5.2;

    this.enemies = [];
    this.pickups = [];
    this.hazards = [];
    this.contrails = [];
    for (const b of this.bullets) b.active = false;
    for (const eb of this.enemyBullets) eb.active = false;
    for (const p of this.particles) p.active = false;
    for (const ft of this.floatingTexts) ft.active = false;

    this.player = this.createInitialPlayer();
    this.player.x = this.width * 0.5;
    this.player.y = this.height * 0.72;

    this.setPhase('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.emitHud(true);
  }

  togglePause(): void {
    if (this.phase === 'playing') {
      this.clearInputs();
      this.setPhase('paused');
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.lastTimestamp = performance.now();
      this.setPhase('playing');
      this.emitHud(true);
    }
  }

  returnToTitle(): void {
    this.clearInputs();
    this.enemies = [];
    this.pickups = [];
    this.hazards = [];
    for (const b of this.bullets) b.active = false;
    for (const eb of this.enemyBullets) eb.active = false;
    this.player = this.createInitialPlayer();
    this.player.x = this.width * 0.5;
    this.player.y = this.height * 0.72;
    this.hordeThreat = 0.14;
    this.setPhase('title');
    this.emitHud(true);
  }

  toggleMute(): void {
    this.save.muted = !this.save.muted;
    this.sound.setMuted(this.save.muted);
    persistSaveData(this.save);
    this.callbacks.onSaveUpdate({...this.save, upgrades: {...this.save.upgrades}});
    this.emitHud(true);
  }

  triggerBomb(): void {
    if (this.phase !== 'playing' || this.defeatDelayTimer > 0) return;
    if (this.player.bombs <= 0) return;
    this.sound.unlock();
    this.player.bombs -= 1;
    this.player.empWaveRadius = 18;
    this.player.empWaveAlpha = 1;
    this.player.invulnTimer = Math.max(this.player.invulnTimer, 0.9);
    this.hitstopTimer = 0.055;
    this.trauma = Math.min(1, this.trauma + 0.75);
    this.hordeThreat = clamp(this.hordeThreat - 0.34, 0.04, 1);
    this.sound.playBomb();
    this.showAlert('EMPナパーム発動！', 1.5);

    // Wipe enemy projectiles
    for (const eb of this.enemyBullets) {
      if (eb.active) {
        this.spawnBurst(eb.x, eb.y, '#ffe59c', 3, 90, 0.25, 'spark');
        eb.active = false;
      }
    }

    // Destroy barricades & damage all enemies heavily
    for (const hz of this.hazards) {
      if (!hz.destroyed && hz.y > -20 && hz.y < this.height) {
        hz.destroyed = true;
        this.spawnBurst(hz.x, hz.y, '#f59e0b', 10, 180, 0.45, 'debris');
      }
    }

    for (const e of this.enemies) {
      if (e.state === 'ko') continue;
      const dmg = e.kind === 'colossus' ? 28 : 999;
      this.damageEnemy(e, dmg, true);
    }

    this.emitHud(true);
  }

  setTouchBoost(active: boolean): void {
    this.sound.unlock();
    this.boostPressedTouch = active;
  }

  private clearInputs(): void {
    this.keys.clear();
    this.pointerActive = false;
    this.pointerId = null;
    this.boostPressedTouch = false;
  }

  private handleResize = (): void => {
    const parent = this.canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : {width: window.innerWidth, height: window.innerHeight};
    const w = Math.max(320, Math.round(rect.width));
    const h = Math.max(420, Math.round(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Wide playable highway that fills mobile comfortably & frames desktop cleanly
    const roadW = w < 640 ? w - 24 : clamp(w * 0.62, 520, 860);
    this.roadLeft = (w - roadW) * 0.5;
    this.roadRight = this.roadLeft + roadW;

    if (this.player) {
      this.player.x = clamp(this.player.x, this.roadLeft + 26, this.roadRight - 26);
      this.player.y = clamp(this.player.y, 70, this.height - 96);
    }
  };

  private screenToWorld(clientX: number, clientY: number): {x: number; y: number} {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: clientX - rect.left,
      y: clientY - rect.top,
    };
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'KeyM' && !e.repeat) {
      this.toggleMute();
      return;
    }

    if (this.phase === 'title') {
      if ((code === 'Enter' || code === 'Space') && !e.repeat) {
        this.startGame();
      }
      return;
    }

    if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if ((code === 'Enter' || code === 'Space' || code === 'KeyR') && !e.repeat) {
        this.startGame();
      }
      return;
    }

    if (this.phase === 'playing') {
      if ((code === 'KeyB' || code === 'KeyQ') && !e.repeat) {
        this.triggerBomb();
        return;
      }
      if (code === 'KeyR' && !e.repeat) {
        this.startGame();
        return;
      }
    }

    this.keys.add(code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'playing') return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    this.sound.unlock();
    const pos = this.screenToWorld(e.clientX, e.clientY);
    this.pointerActive = true;
    this.pointerId = e.pointerId;
    this.pointerTargetX = pos.x;
    // Slight thumb offset on touch so finger doesn't cover the jet
    this.pointerTargetY = e.pointerType === 'touch' ? pos.y - 54 : pos.y;
    this.canvas.setPointerCapture?.(e.pointerId);
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.pointerActive || (this.pointerId !== null && e.pointerId !== this.pointerId)) return;
    const pos = this.screenToWorld(e.clientX, e.clientY);
    this.pointerTargetX = pos.x;
    this.pointerTargetY = e.pointerType === 'touch' ? pos.y - 54 : pos.y;
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (this.pointerId !== null && e.pointerId !== this.pointerId) return;
    this.pointerActive = false;
    this.pointerId = null;
  };

  private onBlurOrHide = (): void => {
    this.clearInputs();
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlurOrHide);
    document.addEventListener('visibilitychange', this.onBlurOrHide);
    this.canvas.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);

    this.resizeObserver = new ResizeObserver(this.handleResize);
    if (this.canvas.parentElement) {
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', this.handleResize);
  }

  destroy(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlurOrHide);
    document.removeEventListener('visibilitychange', this.onBlurOrHide);
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = clamp(rawDt, 0, 0.05);

    this.update(dt);
    this.render();

    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.time += dt;
    this.trauma = Math.max(0, this.trauma - dt * 1.9);
    this.damageVignette = Math.max(0, this.damageVignette - dt * 1.6);

    if (this.phase === 'title') {
      this.updateTitleDemo(dt);
      this.updateParticles(dt);
      this.updateAmbient(dt, 240);
      return;
    }

    if (this.phase === 'paused' || this.phase === 'gameover') {
      this.updateParticles(dt);
      this.updateAmbient(dt, this.phase === 'paused' ? 0 : 90);
      return;
    }

    // Playing state — handle brief defeat beat
    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateParticles(dt);
      this.updateAmbient(dt, 110);
      if (this.defeatDelayTimer <= 0) {
        this.finalizeRun('defeat');
      }
      return;
    }

    // Hitstop freezes simulation physics while shake & flash tick
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt * 0.35);
      return;
    }

    const diff = computeDifficulty(this.elapsedSec, this.distance);
    const boostIntent =
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyE') ||
      this.boostPressedTouch;

    // Player boost state
    const p = this.player;
    if (boostIntent && p.boostEnergy > (p.boosting ? 2 : 18)) {
      if (!p.boosting) {
        this.sound.playBoost();
        this.trauma = Math.min(1, this.trauma + 0.16);
      }
      p.boosting = true;
      p.boostEnergy = Math.max(0, p.boostEnergy - getBoostDrainRate(this.save.upgrades) * dt);
      if (p.boostEnergy <= 0) p.boosting = false;
    } else {
      p.boosting = false;
      p.boostEnergy = Math.min(100, p.boostEnergy + getBoostRegenRate(this.save.upgrades) * dt);
    }
    p.boostDisplayEnergy = damp(p.boostDisplayEnergy, p.boostEnergy, 7, dt);

    const worldSpeed = diff.scrollSpeed * (p.boosting ? 1.85 : 1);
    this.scrollOffset += worldSpeed * dt;
    this.elapsedSec += dt;
    this.distance += (worldSpeed * dt) / 8.8;

    if (this.alertTimer > 0) {
      this.alertTimer -= dt;
      if (this.alertTimer <= 0) this.alertText = '';
    }

    this.updateAmbient(dt, worldSpeed);
    this.updatePlayer(dt);
    this.updateBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateSpawning(dt, diff);
    this.updateHazards(dt, worldSpeed);
    this.updateEnemies(dt, diff, worldSpeed);
    this.updatePickups(dt, worldSpeed);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    if (this.recentKillTimer > 0) {
      this.recentKillTimer -= dt;
    }

    // Escape Victory Check
    if (evaluateVictory(this.mode, this.distance, ESCAPE_TARGET_METERS)) {
      this.distance = ESCAPE_TARGET_METERS;
      this.sound.playVictory();
      this.finalizeRun('victory');
      return;
    }

    // Horde threat reached 100% — horde overwhelms plane!
    if (this.hordeThreat >= 0.995) {
      this.hurtPlayer(1);
      if (this.defeatDelayTimer <= 0 && this.player.hp > 0) {
        this.hordeThreat = 0.68;
        this.showAlert('ホード接近！ブーストか撃破で引き離せ！', 1.8);
      }
    }

    if (this.time - this.lastHudEmit >= 0.06) {
      this.emitHud(false);
    }
  }

  private updateTitleDemo(dt: number): void {
    this.scrollOffset += 235 * dt;
    const targetX = this.width * 0.5 + Math.sin(this.time * 0.65) * Math.min(160, (this.roadRight - this.roadLeft) * 0.25);
    const targetY = this.height * 0.64 + Math.cos(this.time * 0.95) * 18;
    const prevX = this.player.x;
    this.player.x = damp(this.player.x, targetX, 3.5, dt);
    this.player.y = damp(this.player.y, targetY, 3.5, dt);
    const vx = (this.player.x - prevX) / Math.max(dt, 0.001);
    this.player.bank = damp(this.player.bank, clamp(vx / 320, -0.65, 0.65), 8, dt);

    this.player.boostTrailTimer -= dt;
    if (this.player.boostTrailTimer <= 0) {
      this.player.boostTrailTimer = 0.04;
      this.contrails.push({x: this.player.x - 32, y: this.player.y + 18, life: 0.45, maxLife: 0.45, width: 2.2});
      this.contrails.push({x: this.player.x + 32, y: this.player.y + 18, life: 0.45, maxLife: 0.45, width: 2.2});
    }
    this.updateContrails(dt, 235);
  }

  private updateAmbient(dt: number, scrollSpeed: number): void {
    for (const em of this.embers) {
      em.y -= em.speed * dt;
      em.x += em.drift * dt;
      if (em.y < -12) {
        em.y = this.height + 12;
        em.x = Math.random() * this.width;
      }
      if (em.x < -10) em.x = this.width + 10;
      if (em.x > this.width + 10) em.x = -10;
    }
    for (const cl of this.clouds) {
      cl.y += (cl.speed + scrollSpeed * 0.4) * dt;
      if (cl.y - cl.r > this.height + 40) {
        cl.y = -cl.r - 40;
        cl.x = Math.random() * this.width;
      }
    }
  }

  private updateContrails(dt: number, worldSpeed: number): void {
    for (let i = this.contrails.length - 1; i >= 0; i--) {
      const c = this.contrails[i];
      c.y += worldSpeed * 0.85 * dt;
      c.life -= dt;
      if (c.life <= 0) this.contrails.splice(i, 1);
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.flashTimer = Math.max(0, p.flashTimer - dt);
    p.recoil = Math.max(0, p.recoil - dt * 8);
    p.muzzleFlash = Math.max(0, p.muzzleFlash - dt * 16);

    if (p.empWaveAlpha > 0) {
      p.empWaveRadius += Math.max(this.width, this.height) * 1.45 * dt;
      p.empWaveAlpha = Math.max(0, p.empWaveAlpha - dt * 1.45);
    }

    // Movement from keyboard or touch/mouse
    let moveX = 0;
    let moveY = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) moveX -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) moveX += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) moveY -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) moveY += 1;

    const maxSpeed = p.boosting ? 560 : 420;
    if (moveX !== 0 || moveY !== 0) {
      const mag = Math.hypot(moveX, moveY);
      p.vx = damp(p.vx, (moveX / mag) * maxSpeed, 14, dt);
      p.vy = damp(p.vy, (moveY / mag) * maxSpeed, 14, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    } else if (this.pointerActive) {
      const tx = clamp(this.pointerTargetX, this.roadLeft + 26, this.roadRight - 26);
      const ty = clamp(this.pointerTargetY, 72, this.height - 96);
      const prevX = p.x;
      p.x = damp(p.x, tx, 15, dt);
      p.y = damp(p.y, ty, 15, dt);
      p.vx = (p.x - prevX) / Math.max(dt, 0.001);
    } else {
      p.vx = damp(p.vx, 0, 12, dt);
      p.vy = damp(p.vy, 0, 12, dt);
    }

    p.x = clamp(p.x, this.roadLeft + 28, this.roadRight - 28);
    const hordeCeiling = this.height - (68 + this.hordeThreat * 90);
    p.y = clamp(p.y, 78, Math.max(180, hordeCeiling));
    p.bank = damp(p.bank, clamp(p.vx / 400, -1, 1), 12, dt);

    // Wingtip contrails
    p.boostTrailTimer -= dt;
    if (p.boostTrailTimer <= 0) {
      p.boostTrailTimer = p.boosting ? 0.025 : 0.045;
      this.contrails.push({x: p.x - 32, y: p.y + 18, life: 0.36, maxLife: 0.36, width: p.boosting ? 3.2 : 2.1});
      this.contrails.push({x: p.x + 32, y: p.y + 18, life: 0.36, maxLife: 0.36, width: p.boosting ? 3.2 : 2.1});
    }
    this.updateContrails(dt, p.boosting ? 560 : 320);

    // Auto-fire vulcan cannon (always responsive on mobile & desktop!)
    p.fireCooldown -= dt;
    if (p.fireCooldown <= 0) {
      this.firePlayerWeapons();
    }
  }

  private firePlayerWeapons(): void {
    const p = this.player;
    const dmgMult = getBaseDamageMultiplier(this.save.upgrades);
    const rateScale = p.boosting ? 0.78 : 1;

    p.recoil = 0.75;
    p.muzzleFlash = 1;
    this.sound.playShot(p.weaponTier);

    if (p.weaponTier === 1) {
      p.fireCooldown = 0.145 * rateScale;
      this.spawnBullet(p.x - 7, p.y - 28, 0, -880, 1.0 * dmgMult, 4, 'vulcan');
      this.spawnBullet(p.x + 7, p.y - 28, 0, -880, 1.0 * dmgMult, 4, 'vulcan');
    } else if (p.weaponTier === 2) {
      p.fireCooldown = 0.13 * rateScale;
      this.spawnBullet(p.x - 10, p.y - 26, 0, -900, 1.1 * dmgMult, 4.2, 'vulcan');
      this.spawnBullet(p.x + 10, p.y - 26, 0, -900, 1.1 * dmgMult, 4.2, 'vulcan');
      this.spawnBullet(p.x, p.y - 34, 0, -980, 0.9 * dmgMult, 4, 'vulcan');
    } else if (p.weaponTier === 3) {
      p.fireCooldown = 0.125 * rateScale;
      this.spawnBullet(p.x - 10, p.y - 26, 0, -940, 1.2 * dmgMult, 4.5, 'vulcan');
      this.spawnBullet(p.x + 10, p.y - 26, 0, -940, 1.2 * dmgMult, 4.5, 'vulcan');
      this.spawnBullet(p.x - 20, p.y - 14, -145, -830, 0.85 * dmgMult, 4.5, 'spread');
      this.spawnBullet(p.x + 20, p.y - 14, 145, -830, 0.85 * dmgMult, 4.5, 'spread');
    } else {
      // Tier 4 Overdrive: Twin heavy rail + side spread
      p.fireCooldown = 0.118 * rateScale;
      this.spawnBullet(p.x - 11, p.y - 30, 0, -1080, 1.55 * dmgMult, 5.5, 'rail');
      this.spawnBullet(p.x + 11, p.y - 30, 0, -1080, 1.55 * dmgMult, 5.5, 'rail');
      this.spawnBullet(p.x - 22, p.y - 12, -190, -820, 0.95 * dmgMult, 4.8, 'spread');
      this.spawnBullet(p.x + 22, p.y - 12, 190, -820, 0.95 * dmgMult, 4.8, 'spread');
    }
  }

  private spawnBullet(
    x: number,
    y: number,
    vx: number,
    vy: number,
    damage: number,
    radius: number,
    kind: Bullet['kind'],
  ): void {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) {
        b.active = true;
        b.x = x;
        b.y = y;
        b.vx = vx;
        b.vy = vy;
        b.damage = damage;
        b.radius = radius;
        b.kind = kind;
        b.life = 1.6;
        return;
      }
    }
  }

  private spawnEnemyBullet(x: number, y: number, vx: number, vy: number, radius = 6.5, color = '#a8e34d'): void {
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const eb = this.enemyBullets[i];
      if (!eb.active) {
        eb.active = true;
        eb.x = x;
        eb.y = y;
        eb.vx = vx;
        eb.vy = vy;
        eb.radius = radius;
        eb.life = 5;
        eb.color = color;
        return;
      }
    }
  }

  private updateBullets(dt: number): void {
    for (let i = 0; i < this.bullets.length; i++) {
      const b = this.bullets[i];
      if (!b.active) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.y < -40 || b.x < -30 || b.x > this.width + 30) {
        b.active = false;
        continue;
      }

      // Check hazard hits
      let hitSomething = false;
      for (let j = 0; j < this.hazards.length; j++) {
        const hz = this.hazards[j];
        if (hz.destroyed) continue;
        if (circleRectOverlap(b.x, b.y, b.radius, hz.x, hz.y, hz.w, hz.h)) {
          hz.hp -= b.damage;
          this.spawnBurst(b.x, b.y, '#f5c062', 3, 95, 0.2, 'spark');
          if (hz.hp <= 0) {
            hz.destroyed = true;
            this.sound.playKill(true);
            this.trauma = Math.min(1, this.trauma + 0.22);
            this.spawnBurst(hz.x, hz.y, '#e89a2c', 12, 180, 0.45, 'debris');
            this.spawnPickup(hz.x, hz.y, Math.random() < 0.3 ? 'weapon' : 'scrap');
            this.score += calculateKillScore(120, this.combo, this.player.boosting);
          }
          hitSomething = true;
          break;
        }
      }
      if (hitSomething) {
        b.active = false;
        continue;
      }

      // Check enemy hits
      for (let j = 0; j < this.enemies.length; j++) {
        const e = this.enemies[j];
        if (e.state === 'ko') continue;
        if (circleOverlap(b.x, b.y, b.radius, e.x, e.y, e.radius + 4)) {
          this.damageEnemy(e, b.damage, false);
          this.spawnBurst(b.x, b.y, '#f2dc9b', 3, 110, 0.18, 'spark');
          if (b.kind !== 'rail') {
            b.active = false;
            break;
          }
        }
      }
    }
  }

  private updateEnemyBullets(dt: number): void {
    const p = this.player;
    for (let i = 0; i < this.enemyBullets.length; i++) {
      const eb = this.enemyBullets[i];
      if (!eb.active) continue;
      eb.x += eb.vx * dt;
      eb.y += eb.vy * dt;
      eb.life -= dt;
      if (eb.life <= 0 || eb.y > this.height + 40 || eb.y < -40 || eb.x < -40 || eb.x > this.width + 40) {
        eb.active = false;
        continue;
      }
      if (circleOverlap(eb.x, eb.y, eb.radius - 1, p.x, p.y, p.radius - 2)) {
        eb.active = false;
        this.hurtPlayer(1);
      }
    }
  }

  private updateSpawning(dt: number, diff: ReturnType<typeof computeDifficulty>): void {
    const bossActive = this.enemies.some((e) => e.kind === 'colossus' && e.state !== 'ko');

    if (shouldSpawnBoss(this.distance, this.nextBossDistance, bossActive)) {
      this.spawnBoss(diff);
      this.nextBossDistance += 1000;
      this.showAlert('警告：コロッサス出現！', 2.4);
      this.sound.playTelegraph();
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = diff.spawnInterval * (bossActive ? 1.55 : 1);
      const count = bossActive ? 1 : Math.random() < 0.35 && diff.wave >= 2 ? 3 : Math.random() < 0.5 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const kind = pickEnemyKind(Math.random(), diff);
        this.spawnEnemy(kind, diff, i, count);
      }
    }

    this.hazardTimer -= dt;
    if (this.hazardTimer <= 0 && !bossActive) {
      this.hazardTimer = diff.hazardInterval;
      this.spawnHazard();
    }
  }

  private spawnEnemy(
    kind: EnemyKind,
    diff: ReturnType<typeof computeDifficulty>,
    idx = 0,
    total = 1,
  ): void {
    const roadW = this.roadRight - this.roadLeft;
    const margin = 42;
    const baseLane =
      total > 1
        ? this.roadLeft + margin + ((roadW - margin * 2) * (idx + 0.5)) / total + (Math.random() - 0.5) * 40
        : this.roadLeft + margin + Math.random() * Math.max(40, roadW - margin * 2);
    const x = clamp(baseLane, this.roadLeft + 36, this.roadRight - 36);
    const y = -45 - idx * 32;

    const specs: Record<EnemyKind, {hp: number; r: number; score: number; scrap: number}> = {
      runner: {hp: 2, r: 16, score: 80, scrap: 5},
      leaper: {hp: 3, r: 17, score: 150, scrap: 9},
      spitter: {hp: 4, r: 20, score: 190, scrap: 12},
      bloater: {hp: 9, r: 25, score: 290, scrap: 18},
      colossus: {hp: 65, r: 54, score: 1500, scrap: 75},
    };
    const spec = specs[kind];
    const scaledHp = Math.round(spec.hp * diff.hpMult);

    this.enemies.push({
      id: this.entityIdCounter++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: spec.r,
      hp: scaledHp,
      maxHp: scaledHp,
      flashTimer: 0,
      phaseTimer: 0.7 + Math.random() * 0.7,
      state: 'approach',
      telegraphDuration: kind === 'leaper' ? 0.58 : 0.45,
      targetX: x,
      targetY: this.player.y,
      koTimer: 0,
      koSpin: 0,
      animSeed: Math.random() * 10,
      scoreValue: spec.score,
      scrapValue: spec.scrap,
      hasAttackToken: false,
      bossSidePhase: 0,
    });
  }

  private spawnBoss(diff: ReturnType<typeof computeDifficulty>): void {
    const cx = (this.roadLeft + this.roadRight) * 0.5;
    const hp = Math.round(62 * diff.hpMult + diff.wave * 18);
    this.enemies.push({
      id: this.entityIdCounter++,
      kind: 'colossus',
      x: cx,
      y: -90,
      vx: 0,
      vy: 0,
      radius: 52,
      hp,
      maxHp: hp,
      flashTimer: 0,
      phaseTimer: 1.6,
      state: 'approach',
      telegraphDuration: 0.65,
      targetX: cx,
      targetY: 130,
      koTimer: 0,
      koSpin: 0,
      animSeed: 0,
      scoreValue: 1800,
      scrapValue: 90,
      hasAttackToken: true,
      bossSidePhase: 0,
    });
  }

  private spawnHazard(): void {
    const roadW = this.roadRight - this.roadLeft;
    const isBarricade = Math.random() < 0.42;
    const w = isBarricade ? Math.min(118, roadW * 0.28) : 54;
    const h = isBarricade ? 28 : 88;
    const x = clamp(
      this.roadLeft + w * 0.5 + 24 + Math.random() * Math.max(20, roadW - w - 48),
      this.roadLeft + w * 0.5 + 16,
      this.roadRight - w * 0.5 - 16,
    );
    // Avoid overlapping existing hazard vertically near spawn
    if (this.hazards.some((hz) => Math.abs(hz.y - -90) < 150)) return;

    this.hazards.push({
      id: this.entityIdCounter++,
      kind: isBarricade ? 'barricade' : 'wreck',
      x,
      y: -90,
      w,
      h,
      vy: 0,
      hp: isBarricade ? 10 : 18,
      destroyed: false,
      warningAlpha: 1,
      variant: Math.random() < 0.5 ? 0 : 1,
    });
  }

  private spawnPickup(x: number, y: number, kind: PickupKind, value = 10): void {
    this.pickups.push({
      id: this.entityIdCounter++,
      kind,
      x,
      y,
      vy: 115,
      radius: kind === 'scrap' ? 11 : 16,
      bobPhase: Math.random() * Math.PI * 2,
      value,
    });
  }

  private updateHazards(dt: number, worldSpeed: number): void {
    const p = this.player;
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.destroyed) {
        this.hazards.splice(i, 1);
        continue;
      }
      hz.y += worldSpeed * 0.72 * dt;
      if (hz.y > this.height + 120) {
        this.hazards.splice(i, 1);
        continue;
      }
      if (circleRectOverlap(p.x, p.y, p.radius - 2, hz.x, hz.y, hz.w, hz.h)) {
        if (p.boosting) {
          // Smash straight through wrecks while boosting!
          hz.destroyed = true;
          this.sound.playKill(true);
          this.hitstopTimer = 0.04;
          this.trauma = Math.min(1, this.trauma + 0.35);
          this.spawnBurst(hz.x, hz.y, '#f5b841', 16, 220, 0.5, 'debris');
          this.score += calculateKillScore(150, this.combo, true);
          this.spawnFloatingText(hz.x, hz.y - 20, 'SMASH!', '#fde68a', 1.2);
        } else {
          this.hurtPlayer(1);
        }
      }
    }
  }

  private updateEnemies(
    dt: number,
    diff: ReturnType<typeof computeDifficulty>,
    worldSpeed: number,
  ): void {
    const p = this.player;
    let escaped = 0;
    let activeAttackers = this.enemies.filter((e) => e.hasAttackToken && e.state !== 'ko' && e.kind !== 'colossus').length;

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.flashTimer = Math.max(0, e.flashTimer - dt);

      if (e.state === 'ko') {
        e.koTimer -= dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        e.koSpin += dt * 11;
        if (e.koTimer <= 0) this.enemies.splice(i, 1);
        continue;
      }

      if (e.kind === 'runner') {
        // Policy 1: Lane zig-zag swarm chaser
        const dx = p.x - e.x;
        const speedY = (145 + worldSpeed * 0.25) * diff.speedMult;
        e.vx = damp(e.vx, clamp(dx * 0.9, -110, 110) + Math.sin(this.time * 4 + e.animSeed) * 40, 4, dt);
        e.vy = speedY;
        e.x = clamp(e.x + e.vx * dt, this.roadLeft + 26, this.roadRight - 26);
        e.y += e.vy * dt;
      } else if (e.kind === 'leaper') {
        // Policy 2: Stalk -> telegraph lunge -> high-speed line dash
        if (e.state === 'approach') {
          e.y += (120 + worldSpeed * 0.16) * diff.speedMult * dt;
          e.x = damp(e.x, clamp(p.x, this.roadLeft + 34, this.roadRight - 34), 1.4, dt);
          e.phaseTimer -= dt;
          if (e.phaseTimer <= 0 && e.y > 40 && e.y < p.y - 120 && activeAttackers < diff.maxConcurrentAttackers) {
            e.state = 'telegraph';
            e.hasAttackToken = true;
            activeAttackers++;
            e.phaseTimer = e.telegraphDuration;
            e.targetX = p.x;
            e.targetY = p.y + 40;
            this.sound.playTelegraph();
          }
        } else if (e.state === 'telegraph') {
          e.y += 18 * dt;
          e.phaseTimer -= dt;
          if (e.phaseTimer <= 0) {
            const ang = Math.atan2(e.targetY - e.y, e.targetX - e.x);
            const dashSpeed = 520 * diff.speedMult;
            e.vx = Math.cos(ang) * dashSpeed;
            e.vy = Math.sin(ang) * dashSpeed;
            e.state = 'lunge';
          }
        } else if (e.state === 'lunge') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
        }
      } else if (e.kind === 'spitter') {
        // Policy 3: Hover-kiter keeping distance and launching telegraphed acid bursts
        const hoverY = clamp(this.height * 0.24 + Math.sin(e.animSeed) * 45, 95, this.height * 0.34);
        if (e.state === 'approach') {
          e.y = damp(e.y, hoverY, 2.8, dt);
          e.x += Math.sin(this.time * 1.4 + e.animSeed) * 65 * dt;
          e.x = clamp(e.x, this.roadLeft + 40, this.roadRight - 40);
          e.phaseTimer -= dt;
          if (e.phaseTimer <= 0 && e.y > 60 && activeAttackers < diff.maxConcurrentAttackers) {
            e.state = 'telegraph';
            e.hasAttackToken = true;
            activeAttackers++;
            e.phaseTimer = e.telegraphDuration;
          }
        } else if (e.state === 'telegraph') {
          e.phaseTimer -= dt;
          if (e.phaseTimer <= 0) {
            const ang = Math.atan2(p.y - e.y, p.x - e.x);
            const spd = 250 * Math.min(1.3, diff.speedMult);
            for (const spread of [-0.24, 0, 0.24]) {
              this.spawnEnemyBullet(e.x, e.y + 10, Math.cos(ang + spread) * spd, Math.sin(ang + spread) * spd);
            }
            e.state = 'approach';
            e.hasAttackToken = false;
            e.phaseTimer = 2.0 + Math.random() * 0.7;
          }
        }
      } else if (e.kind === 'bloater') {
        // Policy 4: Heavy lumbering juggernaut absorbing fire; bursts acid ring on death
        e.y += (82 + worldSpeed * 0.14) * diff.speedMult * dt;
        e.x = clamp(e.x + Math.sin(this.time * 1.8 + e.animSeed) * 28 * dt, this.roadLeft + 40, this.roadRight - 40);
      } else if (e.kind === 'colossus') {
        // Policy 5: Boss Titan sweeping highway with telegraphed barrages + drone spawns
        const centerX = (this.roadLeft + this.roadRight) * 0.5;
        const roam = Math.max(80, (this.roadRight - this.roadLeft) * 0.32);
        e.y = damp(e.y, 132, 2.2, dt);
        e.bossSidePhase += dt * 0.85;
        e.x = damp(e.x, centerX + Math.sin(e.bossSidePhase) * roam, 2.4, dt);
        e.phaseTimer -= dt;
        if (e.state === 'approach' && e.phaseTimer <= 0) {
          e.state = 'telegraph';
          e.phaseTimer = 0.65;
          this.sound.playTelegraph();
        } else if (e.state === 'telegraph' && e.phaseTimer <= 0) {
          // 5-way fan acid barrage from both bio-pods
          const baseAng = Math.atan2(p.y - e.y, p.x - e.x);
          const spd = 260;
          for (const offset of [-0.52, -0.26, 0, 0.26, 0.52]) {
            this.spawnEnemyBullet(e.x - 50, e.y + 18, Math.cos(baseAng + offset) * spd, Math.sin(baseAng + offset) * spd, 7.5, '#c7f051');
            this.spawnEnemyBullet(e.x + 50, e.y + 18, Math.cos(baseAng + offset) * spd, Math.sin(baseAng + offset) * spd, 7.5, '#c7f051');
          }
          // Occasionally drop a runner escort
          if (this.enemies.length < 10) {
            this.spawnEnemy('runner', diff, 0, 1);
          }
          e.state = 'approach';
          e.phaseTimer = 2.0;
        }
      }

      // Remove enemies that slipped past into the pursuit horde
      if (e.y > this.height + 60) {
        if (e.kind !== 'colossus') escaped++;
        this.enemies.splice(i, 1);
        continue;
      }

      // Collision with player jet
      if (circleOverlap(e.x, e.y, e.radius - 2, p.x, p.y, p.radius - 2)) {
        if (p.boosting && e.kind !== 'colossus') {
          this.damageEnemy(e, 999, true);
          this.spawnFloatingText(e.x, e.y - 16, 'BOOST KO!', '#fde68a', 1.15);
        } else {
          this.hurtPlayer(1);
          if (e.kind !== 'colossus') {
            this.damageEnemy(e, 6, true);
          }
        }
      }
    }

    this.hordeThreat = updateHordePressure(
      this.hordeThreat,
      dt,
      p.boosting,
      this.recentKillTimer > 0,
      escaped,
    );
  }

  private damageEnemy(e: Enemy, amount: number, fromHeavy: boolean): void {
    if (e.state === 'ko') return;
    e.hp -= amount;
    e.flashTimer = 0.055;

    if (e.hp > 0) {
      if (!fromHeavy) this.sound.playHit();
      return;
    }

    // Enemy defeated -> KO transition + juice
    const isBoss = e.kind === 'colossus';
    const isHeavy = e.kind === 'bloater' || isBoss || fromHeavy;
    e.state = 'ko';
    e.hasAttackToken = false;
    e.koTimer = isBoss ? 0.55 : 0.32;
    e.vx = (Math.random() - 0.5) * 180;
    e.vy = -80 - Math.random() * 90;

    this.kills += 1;
    this.combo += 1;
    this.comboTimer = 2.6;
    this.recentKillTimer = 0.65;
    this.hordeThreat = clamp(this.hordeThreat - (isBoss ? 0.4 : 0.032), 0.04, 1);

    const pts = calculateKillScore(e.scoreValue, this.combo, this.player.boosting);
    this.score += pts;

    this.sound.playKill(isHeavy);
    this.hitstopTimer = isBoss ? 0.075 : isHeavy ? 0.035 : 0;
    this.trauma = Math.min(1, this.trauma + (isBoss ? 0.85 : isHeavy ? 0.32 : 0.1));

    this.spawnBurst(
      e.x,
      e.y,
      isBoss ? '#f59e0b' : e.kind === 'leaper' ? '#d94c3c' : '#85a654',
      isBoss ? 36 : isHeavy ? 18 : 10,
      isBoss ? 320 : 185,
      isBoss ? 0.72 : 0.42,
      'blood',
    );
    this.spawnRing(e.x, e.y, isBoss ? 120 : isHeavy ? 48 : 26, isBoss ? '#fde68a' : '#e89a2c');
    this.spawnFloatingText(
      e.x,
      e.y - 12,
      `+${pts}`,
      this.combo >= 10 ? '#fde68a' : '#f2efe9',
      isBoss ? 1.5 : isHeavy ? 1.15 : 0.95,
    );

    // Bloater death releases slow radial acid warning burst
    if (e.kind === 'bloater') {
      const n = 6;
      for (let k = 0; k < n; k++) {
        const ang = (k / n) * Math.PI * 2;
        this.spawnEnemyBullet(e.x, e.y, Math.cos(ang) * 190, Math.sin(ang) * 190, 6, '#e89a2c');
      }
    }

    // Loot drops
    if (isBoss) {
      this.spawnPickup(e.x - 28, e.y, 'weapon');
      this.spawnPickup(e.x + 28, e.y, 'repair');
      this.spawnPickup(e.x, e.y - 20, 'bomb');
      for (let k = 0; k < 5; k++) {
        this.spawnPickup(e.x + (Math.random() - 0.5) * 90, e.y + (Math.random() - 0.5) * 50, 'scrap', 18);
      }
      this.showAlert('コロッサス撃破！', 2.0);
    } else {
      const roll = Math.random();
      if (roll < 0.085 && this.player.weaponTier < MAX_WEAPON_TIER) {
        this.spawnPickup(e.x, e.y, 'weapon');
      } else if (roll < 0.145 && !this.player.shield) {
        this.spawnPickup(e.x, e.y, 'shield');
      } else if (roll < 0.19 && this.player.hp < this.player.maxHp) {
        this.spawnPickup(e.x, e.y, 'repair');
      } else if (roll < 0.22 && this.player.bombs < MAX_BOMBS) {
        this.spawnPickup(e.x, e.y, 'bomb');
      } else {
        this.spawnPickup(e.x, e.y, 'scrap', e.scrapValue);
      }
    }
  }

  private updatePickups(dt: number, worldSpeed: number): void {
    const p = this.player;
    const magnetRange = p.boosting ? 210 : 128;
    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      const dx = p.x - pk.x;
      const dy = p.y - pk.y;
      const dist = Math.hypot(dx, dy);
      if (dist < magnetRange && dist > 1) {
        const pull = (1 - dist / magnetRange) * 520 + 220;
        pk.x += (dx / dist) * pull * dt;
        pk.y += (dy / dist) * pull * dt;
      } else {
        pk.y += (pk.vy + worldSpeed * 0.24) * dt;
      }

      if (pk.y > this.height + 40) {
        this.pickups.splice(i, 1);
        continue;
      }

      if (circleOverlap(pk.x, pk.y, pk.radius + 8, p.x, p.y, p.radius + 6)) {
        this.collectPickup(pk);
        this.pickups.splice(i, 1);
      }
    }
  }

  private collectPickup(pk: Pickup): void {
    const p = this.player;
    if (pk.kind === 'scrap') {
      this.runScrap += pk.value;
      p.boostEnergy = Math.min(100, p.boostEnergy + 9);
      this.sound.playPickup(false);
    } else if (pk.kind === 'weapon') {
      if (p.weaponTier < MAX_WEAPON_TIER) {
        p.weaponTier += 1;
        this.spawnFloatingText(p.x, p.y - 34, `兵装 Lv.${p.weaponTier}`, '#fde68a', 1.2);
      } else {
        this.score += 350;
        this.spawnFloatingText(p.x, p.y - 34, 'MAX +350', '#fde68a', 1.15);
      }
      this.sound.playPickup(true);
    } else if (pk.kind === 'shield') {
      p.shield = true;
      this.spawnFloatingText(p.x, p.y - 34, 'シールド展開', '#7de0c2', 1.15);
      this.sound.playPickup(true);
    } else if (pk.kind === 'repair') {
      if (p.hp < p.maxHp) {
        p.hp += 1;
        this.spawnFloatingText(p.x, p.y - 34, '装甲修復 +1', '#fca5a5', 1.15);
      } else {
        this.score += 250;
      }
      this.sound.playPickup(true);
    } else if (pk.kind === 'bomb') {
      if (p.bombs < MAX_BOMBS) {
        p.bombs += 1;
        this.spawnFloatingText(p.x, p.y - 34, 'EMP爆弾 +1', '#ffffff', 1.15);
      } else {
        this.score += 300;
      }
      this.sound.playPickup(true);
    }
    this.spawnRing(pk.x, pk.y, 26, pk.kind === 'shield' ? '#7de0c2' : '#f5c062');
    this.emitHud(true);
  }

  private hurtPlayer(amount: number): void {
    const p = this.player;
    const res = applyPlayerDamage(p.hp, p.shield, p.invulnTimer, p.boosting, amount);
    if (!res.tookHullDamage && !res.brokeShield) return;

    p.hp = res.nextHp;
    p.shield = res.nextShield;
    p.invulnTimer = res.nextInvulnTimer;
    p.flashTimer = 0.08;
    this.hitstopTimer = 0.055;
    this.trauma = Math.min(1, this.trauma + (res.brokeShield ? 0.35 : 0.72));
    this.damageVignette = res.brokeShield ? 0.35 : 0.9;
    this.sound.playDamage(res.brokeShield);

    if (res.brokeShield) {
      this.spawnRing(p.x, p.y, 68, '#7de0c2');
      this.spawnFloatingText(p.x, p.y - 32, 'シールド破壊', '#7de0c2', 1.2);
    } else {
      this.damageTaken += amount;
      this.combo = 0;
      this.comboTimer = 0;
      this.spawnBurst(p.x, p.y, '#ef5350', 18, 220, 0.5, 'debris');
      this.spawnFloatingText(p.x, p.y - 32, '被弾！', '#fca5a5', 1.25);
    }

    if (res.isDefeated) {
      this.sound.playDefeat();
      this.defeatDelayTimer = 0.55;
      this.spawnBurst(p.x, p.y, '#f59e0b', 34, 300, 0.8, 'debris');
      this.spawnRing(p.x, p.y, 130, '#ef5350');
    }
    this.emitHud(true);
  }

  private finalizeRun(outcome: 'victory' | 'defeat'): void {
    this.outcome = outcome;
    this.clearInputs();
    const clearBonus = outcome === 'victory' ? 2000 : 0;
    this.score += clearBonus;
    const scrapBonus = outcome === 'victory' ? 80 : 0;
    this.runScrap += scrapBonus;

    this.save.bestScore = Math.max(this.save.bestScore, Math.round(this.score));
    this.save.bestDistance = Math.max(this.save.bestDistance, Math.round(this.distance));
    this.save.totalKills += this.kills;
    this.save.scrap += this.runScrap;
    if (outcome === 'victory') {
      this.save.clears += 1;
    }
    persistSaveData(this.save);
    this.callbacks.onSaveUpdate({...this.save, upgrades: {...this.save.upgrades}});
    this.setPhase('gameover');
    this.emitHud(true);
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    life: number,
    kind: Particle['kind'],
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        const ang = Math.random() * Math.PI * 2;
        const mag = (0.35 + Math.random() * 0.75) * speed;
        pt.active = true;
        pt.x = x;
        pt.y = y;
        pt.vx = Math.cos(ang) * mag;
        pt.vy = Math.sin(ang) * mag;
        pt.size = kind === 'debris' ? 4 + Math.random() * 6 : 2.5 + Math.random() * 4;
        pt.life = life * (0.7 + Math.random() * 0.45);
        pt.maxLife = pt.life;
        pt.color = color;
        pt.alpha = 0.95;
        pt.drag = kind === 'debris' ? 0.92 : 0.9;
        pt.grow = kind === 'smoke' ? 28 : 0;
        pt.kind = kind;
        spawned++;
      }
    }
  }

  private spawnRing(x: number, y: number, maxRadius: number, color: string): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) {
        pt.active = true;
        pt.x = x;
        pt.y = y;
        pt.vx = 0;
        pt.vy = 0;
        pt.size = 8;
        pt.life = 0.28;
        pt.maxLife = 0.28;
        pt.color = color;
        pt.alpha = 0.9;
        pt.drag = 1;
        pt.grow = maxRadius * 3.1;
        pt.kind = 'ring';
        return;
      }
    }
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string, scale = 1): void {
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) {
        ft.active = true;
        ft.x = x;
        ft.y = y;
        ft.vy = -52;
        ft.text = text;
        ft.color = color;
        ft.life = 0.78;
        ft.maxLife = 0.78;
        ft.scale = scale;
        return;
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      const d = Math.pow(pt.drag, dt * 60);
      pt.vx *= d;
      pt.vy *= d;
      pt.size += pt.grow * dt;
    }
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      if (!ft.active) continue;
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.92, dt * 60);
      if (ft.life <= 0) ft.active = false;
    }
  }

  private showAlert(text: string, duration = 2.0): void {
    this.alertText = text;
    this.alertTimer = duration;
  }

  private emitHud(force: boolean): void {
    if (!force && this.time - this.lastHudEmit < 0.06) return;
    this.lastHudEmit = this.time;
    const boss = this.enemies.find((e) => e.kind === 'colossus' && e.state !== 'ko');
    const wave = Math.max(1, 1 + Math.floor(this.distance / 500));

    this.callbacks.onHudUpdate({
      phase: this.phase,
      mode: this.mode,
      outcome: this.outcome,
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      shield: this.player.shield,
      score: Math.round(this.score),
      bestScore: Math.max(this.save.bestScore, Math.round(this.score)),
      distance: Math.round(this.distance),
      targetDistance: ESCAPE_TARGET_METERS,
      kills: this.kills,
      combo: this.combo,
      comboTimer: this.comboTimer,
      weaponTier: this.player.weaponTier,
      boostEnergy: Math.round(this.player.boostEnergy),
      boosting: this.player.boosting,
      bombs: this.player.bombs,
      hordeThreat: this.hordeThreat,
      runScrap: this.runScrap,
      totalScrap: this.save.scrap,
      elapsedSec: this.elapsedSec,
      damageTaken: this.damageTaken,
      bossActive: Boolean(boss),
      bossHpRatio: boss ? Math.max(0, boss.hp / boss.maxHp) : 0,
      bossName: boss ? 'コロッサス級感染体' : '',
      wave,
      muted: this.save.muted,
      alertText: this.alertText,
    });
  }

  private render(): void {
    const shakeMag = this.trauma * this.trauma * 15;
    const shakeX = (Math.random() - 0.5) * 2 * shakeMag;
    const shakeY = (Math.random() - 0.5) * 2 * shakeMag;

    renderGameFrame(this.ctx, {
      width: this.width,
      height: this.height,
      roadLeft: this.roadLeft,
      roadRight: this.roadRight,
      scrollOffset: this.scrollOffset,
      time: this.time,
      phase: this.phase,
      mode: this.mode,
      distance: this.distance,
      hordeThreat: this.hordeThreat,
      shakeX,
      shakeY,
      damageVignette: this.damageVignette,
      player: this.player,
      bullets: this.bullets,
      enemyBullets: this.enemyBullets,
      enemies: this.enemies,
      pickups: this.pickups,
      hazards: this.hazards,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      contrails: this.contrails,
      embers: this.embers,
      clouds: this.clouds,
    });
  }
}
