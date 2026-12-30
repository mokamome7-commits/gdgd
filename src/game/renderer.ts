import type {
  Bullet,
  Enemy,
  EnemyBullet,
  FloatingText,
  GameMode,
  GamePhase,
  Hazard,
  Particle,
  Pickup,
  PlayerState,
} from './types';
import {ESCAPE_TARGET_METERS} from './types';

export interface RenderState {
  width: number;
  height: number;
  roadLeft: number;
  roadRight: number;
  scrollOffset: number;
  time: number;
  phase: GamePhase;
  mode: GameMode;
  distance: number;
  hordeThreat: number;
  shakeX: number;
  shakeY: number;
  damageVignette: number;
  player: PlayerState;
  bullets: Bullet[];
  enemyBullets: EnemyBullet[];
  enemies: Enemy[];
  pickups: Pickup[];
  hazards: Hazard[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  contrails: Array<{x: number; y: number; life: number; maxLife: number; width: number}>;
  embers: Array<{x: number; y: number; speed: number; size: number; drift: number; alpha: number}>;
  clouds: Array<{x: number; y: number; r: number; speed: number; alpha: number}>;
}

let cachedGradKey = '';
let cachedTerrainGrad: CanvasGradient | null = null;
let cachedRoadGrad: CanvasGradient | null = null;
let cachedAtmosGrad: CanvasGradient | null = null;

function ensureGradients(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  roadLeft: number,
  roadRight: number,
): void {
  const key = `${w}|${h}|${roadLeft}|${roadRight}`;
  if (key === cachedGradKey && cachedTerrainGrad && cachedRoadGrad && cachedAtmosGrad) {
    return;
  }
  cachedGradKey = key;

  const terrainGrad = ctx.createLinearGradient(0, 0, w, 0);
  terrainGrad.addColorStop(0, '#2a221b');
  terrainGrad.addColorStop(0.16, '#362a20');
  terrainGrad.addColorStop(0.5, '#25211c');
  terrainGrad.addColorStop(0.84, '#362a20');
  terrainGrad.addColorStop(1, '#261f18');
  cachedTerrainGrad = terrainGrad;

  const roadGrad = ctx.createLinearGradient(roadLeft, 0, roadRight, 0);
  roadGrad.addColorStop(0, '#24272a');
  roadGrad.addColorStop(0.12, '#2d3135');
  roadGrad.addColorStop(0.5, '#272a2e');
  roadGrad.addColorStop(0.88, '#2d3135');
  roadGrad.addColorStop(1, '#24272a');
  cachedRoadGrad = roadGrad;

  const atmos = ctx.createLinearGradient(0, 0, 0, h);
  atmos.addColorStop(0, 'rgba(34, 24, 16, 0.34)');
  atmos.addColorStop(0.55, 'rgba(0, 0, 0, 0)');
  atmos.addColorStop(1, 'rgba(148, 48, 22, 0.28)');
  cachedAtmosGrad = atmos;
}

export function renderGameFrame(ctx: CanvasRenderingContext2D, s: RenderState): void {
  const {width: w, height: h, roadLeft, roadRight} = s;
  const roadW = roadRight - roadLeft;
  ensureGradients(ctx, w, h, roadLeft, roadRight);

  ctx.save();
  ctx.translate(s.shakeX, s.shakeY);

  // 1. Scorched shoulder / terrain
  ctx.fillStyle = cachedTerrainGrad!;
  ctx.fillRect(-20, -20, w + 40, h + 40);

  // 2. Burnt roadside trees & dirt craters scrolling
  drawRoadsideScenery(ctx, w, h, roadLeft, roadRight, s.scrollOffset);

  // 3. Asphalt highway slab
  ctx.fillStyle = '#1b1d20';
  ctx.fillRect(roadLeft - 14, -20, roadW + 28, h + 40);
  ctx.fillStyle = cachedRoadGrad!;
  ctx.fillRect(roadLeft, -20, roadW, h + 40);

  // Cracks & worn tire tracks
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  const laneCount = 4;
  const laneW = roadW / laneCount;
  for (let i = 0; i < laneCount; i++) {
    const cx = roadLeft + laneW * (i + 0.5);
    ctx.fillRect(cx - laneW * 0.24, -20, laneW * 0.08, h + 40);
    ctx.fillRect(cx + laneW * 0.16, -20, laneW * 0.08, h + 40);
  }

  // Painted shoulders & guardrails
  ctx.fillStyle = '#8b5e34';
  ctx.fillRect(roadLeft - 8, -20, 8, h + 40);
  ctx.fillRect(roadRight, -20, 8, h + 40);

  ctx.fillStyle = '#d19843';
  ctx.globalAlpha = 0.65;
  ctx.fillRect(roadLeft + 6, -20, 4, h + 40);
  ctx.fillRect(roadRight - 10, -20, 4, h + 40);
  ctx.globalAlpha = 1;

  // Guardrail posts
  const postStep = 64;
  const postOffset = s.scrollOffset % postStep;
  ctx.fillStyle = '#57524a';
  for (let y = postOffset - postStep; y < h + postStep; y += postStep) {
    ctx.fillRect(roadLeft - 14, y, 7, 10);
    ctx.fillRect(roadRight + 7, y, 7, 10);
  }

  // Dashed lane dividers
  const dashStep = 96;
  const dashOffset = s.scrollOffset % dashStep;
  for (let i = 1; i < laneCount; i++) {
    const lx = roadLeft + laneW * i;
    ctx.fillStyle = i === 2 ? 'rgba(229, 165, 62, 0.72)' : 'rgba(218, 212, 198, 0.36)';
    for (let y = dashOffset - dashStep; y < h + dashStep; y += dashStep) {
      ctx.fillRect(lx - (i === 2 ? 3 : 2), y, i === 2 ? 6 : 4, i === 2 ? 52 : 40);
    }
  }

  // Road distance decals & patches
  const decalStep = 280;
  const decalOffset = s.scrollOffset % decalStep;
  for (let y = decalOffset - decalStep; y < h + decalStep; y += decalStep) {
    ctx.fillStyle = 'rgba(18, 20, 22, 0.45)';
    ctx.beginPath();
    ctx.ellipse(roadLeft + roadW * 0.31, y + 35, 34, 14, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(220, 140, 50, 0.14)';
    ctx.fillRect(roadLeft + roadW * 0.62, y + 120, 52, 6);
  }

  // Safe zone runway markings near extraction
  if (s.mode === 'escape' && s.distance >= ESCAPE_TARGET_METERS - 240) {
    const remain = ESCAPE_TARGET_METERS - s.distance;
    const runwayY = h * 0.35 - remain * 4.5;
    drawSafeZoneRunway(ctx, roadLeft, roadRight, runwayY, s.time);
  }

  // 4. Hazards (wrecked cars / burning barricades)
  for (let i = 0; i < s.hazards.length; i++) {
    const hz = s.hazards[i];
    if (hz.destroyed) continue;
    drawHazard(ctx, hz, s.time);
  }

  // 5. Pickups
  for (let i = 0; i < s.pickups.length; i++) {
    drawPickup(ctx, s.pickups[i], s.time);
  }

  // 6. Wingtip contrails
  for (let i = 0; i < s.contrails.length; i++) {
    const c = s.contrails[i];
    const ratio = c.life / c.maxLife;
    ctx.fillStyle = s.player.boosting ? `rgba(255, 198, 92, ${ratio * 0.5})` : `rgba(235, 232, 222, ${ratio * 0.32})`;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.width * (0.6 + (1 - ratio) * 1.4), 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Enemies
  for (let i = 0; i < s.enemies.length; i++) {
    drawEnemy(ctx, s.enemies[i], s.time);
  }

  // 8. Enemy projectiles
  for (let i = 0; i < s.enemyBullets.length; i++) {
    const eb = s.enemyBullets[i];
    if (!eb.active) continue;
    ctx.fillStyle = 'rgba(20, 24, 16, 0.85)';
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.radius + 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = eb.color;
    ctx.beginPath();
    ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f3ffe0';
    ctx.beginPath();
    ctx.arc(eb.x - eb.radius * 0.28, eb.y - eb.radius * 0.28, eb.radius * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9. Player bullets
  for (let i = 0; i < s.bullets.length; i++) {
    const b = s.bullets[i];
    if (!b.active) continue;
    if (b.kind === 'rail') {
      ctx.fillStyle = '#e89a2c';
      ctx.fillRect(b.x - 4, b.y - 22, 8, 38);
      ctx.fillStyle = '#fff5cf';
      ctx.fillRect(b.x - 1.5, b.y - 20, 3, 34);
    } else if (b.kind === 'spread') {
      ctx.fillStyle = '#1b1d20';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f7c15c';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(245, 168, 56, 0.35)';
      ctx.fillRect(b.x - 3.5, b.y - 10, 7, 26);
      ctx.fillStyle = '#fff0b3';
      ctx.fillRect(b.x - 1.8, b.y - 11, 3.6, 18);
    }
  }

  // 10. Player jet + EMP wave
  if (s.player.empWaveAlpha > 0.01) {
    ctx.save();
    ctx.strokeStyle = `rgba(245, 186, 66, ${s.player.empWaveAlpha})`;
    ctx.lineWidth = 10 * s.player.empWaveAlpha + 2;
    ctx.beginPath();
    ctx.arc(s.player.x, s.player.y, s.player.empWaveRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(255, 245, 210, ${s.player.empWaveAlpha * 0.85})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(s.player.x, s.player.y, s.player.empWaveRadius * 0.92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawPlayerJet(ctx, s.player, s.time);

  // 11. Pooled particles
  for (let i = 0; i < s.particles.length; i++) {
    const p = s.particles[i];
    if (!p.active) continue;
    const ratio = p.life / p.maxLife;
    ctx.globalAlpha = Math.max(0, p.alpha * ratio);
    if (p.kind === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1, 5 * ratio);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.kind === 'debris') {
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size * 0.7);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.5, p.size), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;

  // 12. Passing atmospheric cloud shadows
  for (let i = 0; i < s.clouds.length; i++) {
    const cl = s.clouds[i];
    ctx.fillStyle = `rgba(12, 10, 8, ${cl.alpha})`;
    ctx.beginPath();
    ctx.ellipse(cl.x, cl.y, cl.r * 1.45, cl.r * 0.85, -0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // 13. Ambient dusk embers
  for (let i = 0; i < s.embers.length; i++) {
    const em = s.embers[i];
    ctx.fillStyle = `rgba(248, 162, 62, ${em.alpha})`;
    ctx.beginPath();
    ctx.arc(em.x, em.y, em.size, 0, Math.PI * 2);
    ctx.fill();
  }

  // 14. Dynamic pursuit horde wall at the bottom edge (during playing/gameover)
  if (s.phase !== 'title') {
    drawPursuitHorde(ctx, w, h, s.hordeThreat, s.time);
  } else {
    // Subtle distant ambient horde glow on title screen
    drawPursuitHorde(ctx, w, h, 0.11, s.time);
  }

  // 15. Speed lines during afterburner boost
  if (s.player.boosting) {
    ctx.strokeStyle = 'rgba(255, 224, 148, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 16; i++) {
      const lx = ((i * 197 + s.time * 40) % (w + 40)) - 20;
      const ly = ((i * 313 + s.time * 2100) % (h + 180)) - 90;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx, ly + 85);
      ctx.stroke();
    }
  }

  // 16. Floating combat callouts
  for (let i = 0; i < s.floatingTexts.length; i++) {
    const ft = s.floatingTexts[i];
    if (!ft.active) continue;
    const ratio = ft.life / ft.maxLife;
    ctx.globalAlpha = Math.min(1, ratio * 1.4);
    ctx.font = `800 ${Math.round(14 * ft.scale)}px "Archivo", "Noto Sans JP", sans-serif`;
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(12, 14, 16, 0.9)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  }
  ctx.globalAlpha = 1;

  // 17. Dusk atmospheric warm tint at top/bottom edges
  ctx.fillStyle = cachedAtmosGrad!;
  ctx.fillRect(-20, -20, w + 40, h + 40);

  // 18. Damage vignette
  if (s.damageVignette > 0.01) {
    const vGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.22, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
    vGrad.addColorStop(0, 'rgba(217, 65, 54, 0)');
    vGrad.addColorStop(1, `rgba(217, 65, 54, ${Math.min(0.6, s.damageVignette * 0.6)})`);
    ctx.fillStyle = vGrad;
    ctx.fillRect(-20, -20, w + 40, h + 40);
  }

  ctx.restore();
}

function drawRoadsideScenery(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  roadLeft: number,
  roadRight: number,
  scrollOffset: number,
): void {
  const step = 110;
  const baseIdx = Math.floor(scrollOffset / step);
  const yStart = (scrollOffset % step) - step;

  for (let row = 0; row * step + yStart < h + step * 2; row++) {
    const worldIdx = baseIdx - row;
    const y = yStart + row * step;
    const seedL = Math.abs(Math.sin(worldIdx * 12.9898) * 43758.5453) % 1;
    const seedR = Math.abs(Math.sin(worldIdx * 78.233 + 1.7) * 43758.5453) % 1;

    if (roadLeft > 26) {
      const tx = 18 + seedL * Math.max(12, roadLeft - 52);
      const r = 14 + (seedL * 14);
      drawBurntTree(ctx, tx, y + seedR * 40, r, seedL > 0.76);
    }
    if (w - roadRight > 26) {
      const tx = roadRight + 32 + seedR * Math.max(12, w - roadRight - 52);
      const r = 15 + (seedR * 13);
      drawBurntTree(ctx, tx, y + seedL * 40, r, seedR > 0.78);
    }
  }
}

function drawBurntTree(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  smoldering: boolean,
): void {
  ctx.fillStyle = 'rgba(12, 10, 8, 0.5)';
  ctx.beginPath();
  ctx.arc(x + 6, y + 7, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = smoldering ? '#3e2920' : '#2d3326';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = smoldering ? '#5c3621' : '#3a4230';
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.65, 0, Math.PI * 2);
  ctx.fill();

  if (smoldering) {
    ctx.fillStyle = 'rgba(235, 112, 36, 0.72)';
    ctx.beginPath();
    ctx.arc(x + r * 0.12, y - r * 0.08, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSafeZoneRunway(
  ctx: CanvasRenderingContext2D,
  roadLeft: number,
  roadRight: number,
  runwayY: number,
  time: number,
): void {
  const rw = roadRight - roadLeft;
  const cx = (roadLeft + roadRight) * 0.5;
  ctx.save();
  ctx.fillStyle = 'rgba(232, 154, 44, 0.18)';
  ctx.fillRect(roadLeft, runwayY - 80, rw, 160);
  // Landing lights
  const blink = Math.sin(time * 10) > 0 ? 1 : 0.4;
  for (let i = 0; i < 6; i++) {
    const ly = runwayY - 60 + i * 28;
    ctx.fillStyle = `rgba(255, 224, 130, ${blink})`;
    ctx.beginPath();
    ctx.arc(roadLeft + 18, ly, 5, 0, Math.PI * 2);
    ctx.arc(roadRight - 18, ly, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.font = '800 22px "Archivo", "Noto Sans JP", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 240, 196, 0.85)';
  ctx.fillText('SAFE ZONE', cx, runwayY + 8);
  ctx.restore();
}

function drawPlayerJet(ctx: CanvasRenderingContext2D, p: PlayerState, time: number): void {
  ctx.save();
  ctx.translate(p.x, p.y + p.recoil * 4);

  // Blink during invulnerability
  if (p.invulnTimer > 0 && Math.floor(time * 18) % 2 === 0 && !p.boosting) {
    ctx.globalAlpha = 0.55;
  }

  // Ground shadow offset (sells altitude!)
  ctx.save();
  ctx.translate(22, 26);
  ctx.scale(0.86 - Math.abs(p.bank) * 0.12, 0.86);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  traceJetBody(ctx);
  ctx.fill();
  ctx.restore();

  // Banking scale
  const scaleX = 1 - Math.abs(p.bank) * 0.16;
  ctx.rotate(p.bank * 0.16);
  ctx.scale(scaleX, 1);

  // Twin afterburner exhaust cones
  const flicker = 0.85 + Math.sin(time * 62) * 0.18;
  const flameLen = (p.boosting ? 56 : 26) * flicker;
  const flameOuter = p.boosting ? '#f5b841' : '#e8832c';
  const flameInner = p.boosting ? '#fffbe0' : '#ffe3a3';

  for (const ex of [-9, 9]) {
    ctx.fillStyle = flameOuter;
    ctx.beginPath();
    ctx.moveTo(ex - 5, 25);
    ctx.lineTo(ex, 25 + flameLen);
    ctx.lineTo(ex + 5, 25);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = flameInner;
    ctx.beginPath();
    ctx.moveTo(ex - 2.6, 25);
    ctx.lineTo(ex, 25 + flameLen * 0.65);
    ctx.lineTo(ex + 2.6, 25);
    ctx.closePath();
    ctx.fill();
  }

  // Boost shock cone aura
  if (p.boosting) {
    ctx.strokeStyle = 'rgba(255, 224, 130, 0.72)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-42, 26);
    ctx.quadraticCurveTo(0, -56, 42, 26);
    ctx.stroke();
  }

  // Outer silhouette ink
  ctx.fillStyle = '#121518';
  ctx.save();
  ctx.scale(1.08, 1.07);
  traceJetBody(ctx);
  ctx.fill();
  ctx.restore();

  // Fuselage paint (tactical olive-slate)
  ctx.fillStyle = p.flashTimer > 0 ? '#ffffff' : '#657a5e';
  traceJetBody(ctx);
  ctx.fill();

  if (p.flashTimer <= 0) {
    // Wing highlight left / shadow right
    ctx.fillStyle = '#7e9476';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(-7, 2);
    ctx.lineTo(-34, 16);
    ctx.lineTo(-6, 12);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#485743';
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.lineTo(7, 2);
    ctx.lineTo(34, 16);
    ctx.lineTo(6, 12);
    ctx.lineTo(0, 26);
    ctx.closePath();
    ctx.fill();

    // Amber squadron wing stripes
    ctx.fillStyle = '#e08e32';
    ctx.fillRect(-28, 8, 12, 4);
    ctx.fillRect(16, 8, 12, 4);

    // Weapon pods scale visually with weaponTier
    if (p.weaponTier >= 2) {
      ctx.fillStyle = '#2d3236';
      ctx.fillRect(-22, -4, 5, 16);
      ctx.fillRect(17, -4, 5, 16);
    }
    if (p.weaponTier >= 3) {
      ctx.fillStyle = '#e89a2c';
      ctx.fillRect(-21, -8, 3, 6);
      ctx.fillRect(18, -8, 3, 6);
    }

    // Twin vertical stabilizers
    ctx.fillStyle = '#3c4938';
    ctx.beginPath();
    ctx.moveTo(-10, 12);
    ctx.lineTo(-16, 26);
    ctx.lineTo(-6, 24);
    ctx.closePath();
    ctx.moveTo(10, 12);
    ctx.lineTo(16, 26);
    ctx.lineTo(6, 24);
    ctx.closePath();
    ctx.fill();

    // Amber cockpit canopy
    ctx.fillStyle = '#1b1f23';
    ctx.beginPath();
    ctx.ellipse(0, -10, 5.5, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e89a2c';
    ctx.beginPath();
    ctx.ellipse(0, -10, 3.8, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff0c2';
    ctx.beginPath();
    ctx.ellipse(-1.2, -13, 1.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Muzzle flash
  if (p.muzzleFlash > 0) {
    ctx.fillStyle = '#fff3b8';
    ctx.beginPath();
    ctx.arc(0, -37, 7 * p.muzzleFlash + 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shield bubble
  if (p.shield) {
    const pulse = 0.72 + Math.sin(time * 8) * 0.16;
    ctx.strokeStyle = `rgba(116, 212, 178, ${pulse})`;
    ctx.fillStyle = `rgba(116, 212, 178, ${0.14 * pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -1, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function traceJetBody(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.moveTo(0, -36);
  ctx.lineTo(5, -18);
  ctx.lineTo(9, -4);
  ctx.lineTo(36, 16);
  ctx.lineTo(34, 23);
  ctx.lineTo(10, 14);
  ctx.lineTo(10, 24);
  ctx.lineTo(20, 30);
  ctx.lineTo(18, 34);
  ctx.lineTo(5, 29);
  ctx.lineTo(0, 27);
  ctx.lineTo(-5, 29);
  ctx.lineTo(-18, 34);
  ctx.lineTo(-20, 30);
  ctx.lineTo(-10, 24);
  ctx.lineTo(-10, 14);
  ctx.lineTo(-34, 23);
  ctx.lineTo(-36, 16);
  ctx.lineTo(-9, -4);
  ctx.lineTo(-5, -18);
  ctx.closePath();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  ctx.save();
  ctx.translate(e.x, e.y);

  if (e.state === 'ko') {
    const alpha = Math.max(0, e.koTimer / 0.35);
    ctx.globalAlpha = alpha;
    ctx.rotate(e.koSpin);
    const sc = 0.65 + alpha * 0.35;
    ctx.scale(sc, sc);
  }

  // Telegraph rings and lunge sightline
  if (e.state === 'telegraph' && e.kind === 'leaper') {
    const progress = 1 - Math.max(0, e.phaseTimer / e.telegraphDuration);
    ctx.save();
    ctx.strokeStyle = `rgba(245, 158, 11, ${0.45 + progress * 0.55})`;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(e.targetX - e.x, e.targetY - e.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 14 * (1 - progress) + 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else if (e.state === 'telegraph' && e.kind === 'spitter') {
    const pulse = 0.6 + Math.sin(time * 28) * 0.4;
    ctx.strokeStyle = `rgba(182, 230, 82, ${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 10, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(4, 7, e.radius * 0.92, e.radius * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  const flash = e.flashTimer > 0;
  const gait = Math.sin(time * 10 + e.animSeed * 6);

  if (e.kind === 'runner') {
    // Flailing arms
    ctx.strokeStyle = '#16191c';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-14, 14 + gait * 4);
    ctx.moveTo(10, -2);
    ctx.lineTo(14, 14 - gait * 4);
    ctx.stroke();

    ctx.strokeStyle = flash ? '#fff' : '#6c7e58';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -2);
    ctx.lineTo(-14, 14 + gait * 4);
    ctx.moveTo(10, -2);
    ctx.lineTo(14, 14 - gait * 4);
    ctx.stroke();

    // Torso/shoulders
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.ellipse(0, 0, 15, 11, gait * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#576846';
    ctx.beginPath();
    ctx.ellipse(0, 0, 12, 8.5, gait * 0.12, 0, Math.PI * 2);
    ctx.fill();
    // Head
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.arc(0, 2, 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#859c6c';
    ctx.beginPath();
    ctx.arc(0, 2, 7.2, 0, Math.PI * 2);
    ctx.fill();
    // Glowing eyes facing player
    ctx.fillStyle = '#ef6a3a';
    ctx.fillRect(-3.8, 5, 2.5, 2.5);
    ctx.fillRect(1.5, 5, 2.5, 2.5);
  } else if (e.kind === 'leaper') {
    const crouch = e.state === 'telegraph' ? 0.85 : 1;
    ctx.scale(1 / crouch, crouch);
    // Claws / spiked silhouette
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.moveTo(0, 20);
    ctx.lineTo(-18, -6);
    ctx.lineTo(-8, -16);
    ctx.lineTo(0, -10);
    ctx.lineTo(8, -16);
    ctx.lineTo(18, -6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#9c3d32';
    ctx.beginPath();
    ctx.moveTo(0, 15);
    ctx.lineTo(-13, -5);
    ctx.lineTo(-6, -12);
    ctx.lineTo(0, -6);
    ctx.lineTo(6, -12);
    ctx.lineTo(13, -5);
    ctx.closePath();
    ctx.fill();
    // Spine stripe & eyes
    ctx.fillStyle = '#f5b841';
    ctx.fillRect(-2, -6, 4, 12);
    ctx.fillStyle = '#fff1b8';
    ctx.fillRect(-5, 6, 3, 3);
    ctx.fillRect(2, 6, 3, 3);
  } else if (e.kind === 'spitter') {
    const breathe = 1 + Math.sin(time * 6 + e.animSeed) * 0.08;
    ctx.scale(breathe, 1 / breathe);
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius + 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#4d6138';
    ctx.beginPath();
    ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
    ctx.fill();
    // Acid sacs
    ctx.fillStyle = flash ? '#fff' : '#b4e052';
    ctx.beginPath();
    ctx.arc(-9, -4, 7, 0, Math.PI * 2);
    ctx.arc(9, -4, 7, 0, Math.PI * 2);
    ctx.arc(0, 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f1ffbf';
    ctx.beginPath();
    ctx.arc(-10, -6, 2.5, 0, Math.PI * 2);
    ctx.arc(8, -6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'bloater') {
    // Heavy armored hulk
    ctx.fillStyle = '#16191c';
    ctx.beginPath();
    ctx.roundRect(-e.radius - 2, -e.radius * 0.85, (e.radius + 2) * 2, e.radius * 1.7, 12);
    ctx.fill();
    ctx.fillStyle = flash ? '#fff' : '#585143';
    ctx.beginPath();
    ctx.roundRect(-e.radius + 2, -e.radius * 0.72, (e.radius - 2) * 2, e.radius * 1.44, 10);
    ctx.fill();
    // Toxic fissures
    ctx.strokeStyle = flash ? '#fff' : '#d99a32';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(0, 4);
    ctx.lineTo(14, -6);
    ctx.stroke();
    ctx.fillStyle = '#e86f32';
    ctx.fillRect(-8, 10, 5, 4);
    ctx.fillRect(3, 10, 5, 4);
  } else if (e.kind === 'colossus') {
    drawColossusBoss(ctx, e, flash, time);
  }

  // HP bar for tankier enemies (not runners)
  if (e.kind !== 'runner' && e.kind !== 'colossus' && e.hp < e.maxHp && e.state !== 'ko') {
    const bw = e.radius * 1.8;
    ctx.fillStyle = 'rgba(14, 16, 18, 0.85)';
    ctx.fillRect(-bw * 0.5, -e.radius - 13, bw, 5);
    ctx.fillStyle = '#e89a2c';
    ctx.fillRect(-bw * 0.5 + 1, -e.radius - 12, (bw - 2) * Math.max(0, e.hp / e.maxHp), 3);
  }

  ctx.restore();
}

function drawColossusBoss(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  flash: boolean,
  time: number,
): void {
  const pulse = Math.sin(time * 7) * 0.5 + 0.5;
  // Massive armored wings / shoulder bio-pods
  ctx.fillStyle = '#121417';
  ctx.beginPath();
  ctx.roundRect(-78, -36, 156, 72, 20);
  ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#4a413b';
  ctx.beginPath();
  ctx.roundRect(-72, -30, 144, 60, 16);
  ctx.fill();

  // Left & right weapon pods
  for (const sx of [-54, 54]) {
    ctx.fillStyle = '#25211e';
    ctx.beginPath();
    ctx.arc(sx, 14, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = e.state === 'telegraph' ? '#e8f542' : '#96c93d';
    ctx.beginPath();
    ctx.arc(sx, 14, 11 + pulse * 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Central mutated carapace
  ctx.fillStyle = '#121417';
  ctx.beginPath();
  ctx.arc(0, -4, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = flash ? '#fff' : '#634f44';
  ctx.beginPath();
  ctx.arc(0, -4, 36, 0, Math.PI * 2);
  ctx.fill();

  // Exposed pulsing weakpoint core
  ctx.fillStyle = flash ? '#fff' : `rgba(232, 92, 46, ${0.75 + pulse * 0.25})`;
  ctx.beginPath();
  ctx.arc(0, 6, 16 + pulse * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffe59c';
  ctx.beginPath();
  ctx.arc(0, 6, 8, 0, Math.PI * 2);
  ctx.fill();

  // Jagged mandibles
  ctx.fillStyle = '#e5dac3';
  ctx.beginPath();
  ctx.moveTo(-22, 26);
  ctx.lineTo(-10, 42);
  ctx.lineTo(-6, 26);
  ctx.moveTo(22, 26);
  ctx.lineTo(10, 42);
  ctx.lineTo(6, 26);
  ctx.fill();
}

function drawHazard(ctx: CanvasRenderingContext2D, hz: Hazard, time: number): void {
  ctx.save();
  ctx.translate(hz.x, hz.y);

  // Top-of-screen lane warning arrow if still entering
  if (hz.y < -hz.h * 0.3) {
    ctx.restore();
    return;
  }

  // Shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fillRect(-hz.w * 0.5 + 7, -hz.h * 0.5 + 8, hz.w, hz.h);

  if (hz.kind === 'wreck') {
    ctx.fillStyle = '#181a1c';
    ctx.beginPath();
    ctx.roundRect(-hz.w * 0.5 - 2, -hz.h * 0.5 - 2, hz.w + 4, hz.h + 4, 8);
    ctx.fill();
    ctx.fillStyle = hz.variant === 0 ? '#7c3c28' : '#4a5054';
    ctx.beginPath();
    ctx.roundRect(-hz.w * 0.5, -hz.h * 0.5, hz.w, hz.h, 7);
    ctx.fill();
    // Broken windshield & rust roof
    ctx.fillStyle = '#24272a';
    ctx.fillRect(-hz.w * 0.36, -hz.h * 0.25, hz.w * 0.72, hz.h * 0.22);
    ctx.fillStyle = 'rgba(235, 130, 38, 0.7)';
    const flicker = 0.65 + Math.sin(time * 16 + hz.id) * 0.35;
    ctx.beginPath();
    ctx.arc(hz.w * 0.16, -hz.h * 0.18, 9 * flicker, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe59c';
    ctx.beginPath();
    ctx.arc(hz.w * 0.16, -hz.h * 0.18, 4 * flicker, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Striped concrete road barricade
    ctx.fillStyle = '#181a1c';
    ctx.fillRect(-hz.w * 0.5 - 2, -hz.h * 0.5 - 2, hz.w + 4, hz.h + 4);
    ctx.fillStyle = '#8b857a';
    ctx.fillRect(-hz.w * 0.5, -hz.h * 0.5, hz.w, hz.h);
    ctx.fillStyle = '#d98a2b';
    const stripeW = 14;
    for (let sx = -hz.w * 0.5; sx < hz.w * 0.5; sx += stripeW * 2) {
      ctx.fillRect(sx, -hz.h * 0.5, Math.min(stripeW, hz.w * 0.5 - sx), hz.h);
    }
  }
  ctx.restore();
}

function drawPickup(ctx: CanvasRenderingContext2D, p: Pickup, time: number): void {
  const bob = Math.sin(time * 5 + p.bobPhase) * 3;
  ctx.save();
  ctx.translate(p.x, p.y + bob);

  if (p.kind === 'scrap') {
    ctx.rotate(time * 2.5 + p.bobPhase);
    ctx.fillStyle = '#16191c';
    ctx.fillRect(-8, -8, 16, 16);
    ctx.fillStyle = '#e8a83c';
    ctx.fillRect(-6, -6, 12, 12);
    ctx.fillStyle = '#fff0b8';
    ctx.fillRect(-3, -3, 5, 5);
  } else {
    const ringColor =
      p.kind === 'weapon'
        ? '#f59e0b'
        : p.kind === 'shield'
          ? '#5fd1ad'
          : p.kind === 'repair'
            ? '#ef5350'
            : '#f8fafc';
    ctx.fillStyle = 'rgba(14, 16, 18, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = ringColor;
    ctx.font = '900 13px "Archivo", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = p.kind === 'weapon' ? 'W' : p.kind === 'shield' ? 'S' : p.kind === 'repair' ? '+' : 'B';
    ctx.fillText(label, 0, 1);
  }

  ctx.restore();
}

function drawPursuitHorde(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  threat: number,
  time: number,
): void {
  const baseHeight = 28 + threat * Math.min(185, h * 0.25);
  const topY = h - baseHeight;

  // Fiery/ochre smog backdrop rising from horde
  const smog = ctx.createLinearGradient(0, topY - 64, 0, h);
  smog.addColorStop(0, 'rgba(195, 58, 28, 0)');
  smog.addColorStop(0.55, `rgba(170, 50, 24, ${(0.18 + threat * 0.4).toFixed(2)})`);
  smog.addColorStop(1, 'rgba(22, 14, 12, 0.96)');
  ctx.fillStyle = smog;
  ctx.fillRect(-10, topY - 64, w + 20, baseHeight + 80);

  // Back silhouette layer of surging zombies
  ctx.fillStyle = '#1b1412';
  ctx.beginPath();
  ctx.moveTo(-10, h + 20);
  const segs = Math.max(18, Math.floor(w / 28));
  for (let i = 0; i <= segs; i++) {
    const px = (i / segs) * (w + 20) - 10;
    const wave =
      Math.sin(i * 1.15 + time * 5.2) * (10 + threat * 12) +
      Math.cos(i * 2.3 - time * 3.8) * 7;
    ctx.lineTo(px, topY + wave);
  }
  ctx.lineTo(w + 10, h + 20);
  ctx.closePath();
  ctx.fill();

  // Foreground silhouettes with grasping arms & red/amber eyes
  ctx.fillStyle = '#110d0c';
  ctx.beginPath();
  ctx.moveTo(-10, h + 20);
  for (let i = 0; i <= segs; i++) {
    const px = (i / segs) * (w + 20) - 10;
    const bump = Math.sin(i * 1.7 - time * 6.5) * 9 + Math.cos(i * 3.1 + time * 4) * 5;
    ctx.lineTo(px, topY + 18 + bump);
  }
  ctx.lineTo(w + 10, h + 20);
  ctx.closePath();
  ctx.fill();

  // Glowing eyes scattered inside the horde mass
  const eyeCount = Math.floor(6 + threat * 22);
  for (let i = 0; i < eyeCount; i++) {
    const seed = (i * 137.5) % w;
    const ey = topY + 26 + ((i * 29) % Math.max(18, baseHeight - 24));
    const flicker = 0.55 + Math.sin(time * 9 + i * 2.1) * 0.45;
    ctx.fillStyle = `rgba(245, 110, 48, ${flicker * (0.45 + threat * 0.55)})`;
    ctx.fillRect(seed, ey, 3, 2.5);
    ctx.fillRect(seed + 6, ey, 3, 2.5);
  }
}
