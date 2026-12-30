export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type GameMode = 'escape' | 'endless';
export type EndOutcome = 'victory' | 'defeat' | null;
export type EnemyKind = 'runner' | 'leaper' | 'spitter' | 'bloater' | 'colossus';
export type PickupKind = 'scrap' | 'weapon' | 'shield' | 'repair' | 'bomb';
export type HazardKind = 'wreck' | 'barricade';
export type UpgradeKey = 'hull' | 'weapon' | 'boost';

export const ESCAPE_TARGET_METERS = 3000;
export const MAX_PLAYER_HULL = 6;
export const BASE_PLAYER_HULL = 3;
export const BASE_BOMBS = 2;
export const MAX_BOMBS = 4;
export const MAX_WEAPON_TIER = 4;
export const MAX_UPGRADE_LEVEL = 5;

export const UPGRADE_BASE_COST: Record<UpgradeKey, number> = {
  hull: 60,
  weapon: 80,
  boost: 70,
};

export interface UpgradeLevels {
  hull: number;
  weapon: number;
  boost: number;
}

export interface SaveData {
  bestScore: number;
  bestDistance: number;
  totalKills: number;
  scrap: number;
  upgrades: UpgradeLevels;
  muted: boolean;
  clears: number;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  bank: number; // -1..1 visual roll
  radius: number;
  hp: number;
  maxHp: number;
  shield: boolean;
  invulnTimer: number;
  flashTimer: number;
  fireCooldown: number;
  weaponTier: number; // 1..4
  overdriveTimer: number;
  boostEnergy: number; // 0..100
  boostDisplayEnergy: number; // trailing ghost bar
  boosting: boolean;
  boostCooldown: number;
  boostTrailTimer: number;
  bombs: number;
  empWaveRadius: number;
  empWaveAlpha: number;
  recoil: number;
  muzzleFlash: number;
}

export interface Bullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  radius: number;
  kind: 'vulcan' | 'rail' | 'spread';
  life: number;
}

export interface EnemyBullet {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  color: string;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  flashTimer: number;
  phaseTimer: number;
  state: 'approach' | 'telegraph' | 'lunge' | 'orbit' | 'ko';
  telegraphDuration: number;
  targetX: number;
  targetY: number;
  koTimer: number;
  koSpin: number;
  animSeed: number;
  scoreValue: number;
  scrapValue: number;
  hasAttackToken: boolean;
  bossSidePhase: number;
}

export interface Pickup {
  id: number;
  kind: PickupKind;
  x: number;
  y: number;
  vy: number;
  radius: number;
  bobPhase: number;
  value: number;
}

export interface Hazard {
  id: number;
  kind: HazardKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vy: number;
  hp: number;
  destroyed: boolean;
  warningAlpha: number;
  variant: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  alpha: number;
  drag: number;
  grow: number;
  kind: 'spark' | 'smoke' | 'ring' | 'debris' | 'blood';
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  scale: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  outcome: EndOutcome;
  hp: number;
  maxHp: number;
  shield: boolean;
  score: number;
  bestScore: number;
  distance: number;
  targetDistance: number;
  kills: number;
  combo: number;
  comboTimer: number;
  weaponTier: number;
  boostEnergy: number;
  boosting: boolean;
  bombs: number;
  hordeThreat: number; // 0..1 proximity warning
  runScrap: number;
  totalScrap: number;
  elapsedSec: number;
  damageTaken: number;
  bossActive: boolean;
  bossHpRatio: number;
  bossName: string;
  wave: number;
  muted: boolean;
  alertText: string;
}

export interface DifficultyParams {
  wave: number;
  spawnInterval: number;
  hazardInterval: number;
  speedMult: number;
  hpMult: number;
  leaperChance: number;
  spitterChance: number;
  bloaterChance: number;
  maxConcurrentAttackers: number;
  scrollSpeed: number;
}
