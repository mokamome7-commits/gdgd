import {
  BASE_PLAYER_HULL,
  ESCAPE_TARGET_METERS,
  MAX_PLAYER_HULL,
  MAX_UPGRADE_LEVEL,
  UPGRADE_BASE_COST,
  type DifficultyParams,
  type EnemyKind,
  type GameMode,
  type UpgradeKey,
  type UpgradeLevels,
} from './types';

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function circleOverlap(
  x1: number,
  y1: number,
  r1: number,
  x2: number,
  y2: number,
  r2: number,
): boolean {
  const dx = x1 - x2;
  const dy = y1 - y2;
  const rSum = r1 + r2;
  return dx * dx + dy * dy <= rSum * rSum;
}

export function circleRectOverlap(
  cx: number,
  cy: number,
  cr: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
): boolean {
  const halfW = rw * 0.5;
  const halfH = rh * 0.5;
  const closestX = clamp(cx, rx - halfW, rx + halfW);
  const closestY = clamp(cy, ry - halfH, ry + halfH);
  const dx = cx - closestX;
  const dy = cy - closestY;
  return dx * dx + dy * dy <= cr * cr;
}

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return 0;
  return Math.round(UPGRADE_BASE_COST[key] * Math.pow(1.65, currentLevel));
}

export function getMaxPlayerHull(upgrades: UpgradeLevels): number {
  return clamp(BASE_PLAYER_HULL + Math.min(upgrades.hull, 3), BASE_PLAYER_HULL, MAX_PLAYER_HULL);
}

export function getBaseDamageMultiplier(upgrades: UpgradeLevels): number {
  return 1 + upgrades.weapon * 0.16;
}

export function getBoostRegenRate(upgrades: UpgradeLevels): number {
  // Energy per second
  return 13 + upgrades.boost * 3.2;
}

export function getBoostDrainRate(upgrades: UpgradeLevels): number {
  // Energy per second while boosting
  return Math.max(24, 38 - upgrades.boost * 2.5);
}

export function getComboMultiplier(combo: number): number {
  if (combo <= 0) return 1;
  return Math.min(8, 1 + Math.floor(combo / 5) * 0.5);
}

export function calculateKillScore(baseScore: number, combo: number, boosting: boolean): number {
  const mult = getComboMultiplier(combo);
  const boostBonus = boosting ? 1.25 : 1;
  return Math.round(baseScore * mult * boostBonus);
}

export function computeDifficulty(elapsedSec: number, distanceMeters: number): DifficultyParams {
  // Approachable first 10-15s, ramps smoothly across 5+ knobs
  const progress = elapsedSec / 120 + distanceMeters / 4500;
  const wave = Math.max(1, 1 + Math.floor(distanceMeters / 500));

  const spawnInterval = clamp(1.38 - progress * 0.68, 0.42, 1.38);
  const hazardInterval = clamp(5.2 - progress * 2.1, 2.3, 5.2);
  const speedMult = clamp(0.92 + progress * 0.55, 0.92, 1.75);
  const hpMult = clamp(1 + progress * 0.85, 1, 2.6);

  const leaperChance = elapsedSec < 6 ? 0 : clamp(0.14 + progress * 0.22, 0.14, 0.36);
  const spitterChance = elapsedSec < 12 ? 0 : clamp(0.08 + progress * 0.18, 0.08, 0.26);
  const bloaterChance = elapsedSec < 16 ? 0 : clamp(0.06 + progress * 0.14, 0.06, 0.18);

  const maxConcurrentAttackers = clamp(2 + Math.floor(wave * 0.6), 2, 5);
  const scrollSpeed = clamp(250 + progress * 160, 250, 480);

  return {
    wave,
    spawnInterval,
    hazardInterval,
    speedMult,
    hpMult,
    leaperChance,
    spitterChance,
    bloaterChance,
    maxConcurrentAttackers,
    scrollSpeed,
  };
}

export function pickEnemyKind(roll: number, params: DifficultyParams): EnemyKind {
  const r = clamp(roll, 0, 0.9999);
  let acc = params.bloaterChance;
  if (r < acc) return 'bloater';
  acc += params.spitterChance;
  if (r < acc) return 'spitter';
  acc += params.leaperChance;
  if (r < acc) return 'leaper';
  return 'runner';
}

export function shouldSpawnBoss(
  distanceMeters: number,
  nextBossDistance: number,
  bossActive: boolean,
): boolean {
  return !bossActive && distanceMeters >= nextBossDistance;
}

export function updateHordePressure(
  currentThreat: number,
  dt: number,
  boosting: boolean,
  recentKillDecay: boolean,
  enemyEscapeCount: number,
): number {
  let delta = 0.028 * dt;
  if (boosting) {
    delta -= 0.16 * dt;
  }
  if (recentKillDecay) {
    delta -= 0.075 * dt;
  }
  if (enemyEscapeCount > 0) {
    delta += enemyEscapeCount * 0.055;
  }
  return clamp(currentThreat + delta, 0.04, 1);
}

export function evaluateVictory(
  mode: GameMode,
  distanceMeters: number,
  targetMeters: number = ESCAPE_TARGET_METERS,
): boolean {
  return mode === 'escape' && distanceMeters >= targetMeters;
}

export interface DamageResult {
  nextHp: number;
  nextShield: boolean;
  nextInvulnTimer: number;
  tookHullDamage: boolean;
  brokeShield: boolean;
  isDefeated: boolean;
}

export function applyPlayerDamage(
  hp: number,
  shield: boolean,
  invulnTimer: number,
  boosting: boolean,
  amount: number = 1,
): DamageResult {
  if (invulnTimer > 0 || boosting) {
    return {
      nextHp: hp,
      nextShield: shield,
      nextInvulnTimer: invulnTimer,
      tookHullDamage: false,
      brokeShield: false,
      isDefeated: false,
    };
  }
  if (shield) {
    return {
      nextHp: hp,
      nextShield: false,
      nextInvulnTimer: 1.0,
      tookHullDamage: false,
      brokeShield: true,
      isDefeated: false,
    };
  }
  const nextHp = Math.max(0, hp - amount);
  return {
    nextHp,
    nextShield: false,
    nextInvulnTimer: 1.25,
    tookHullDamage: true,
    brokeShield: false,
    isDefeated: nextHp <= 0,
  };
}
