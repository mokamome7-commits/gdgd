import type {SaveData, UpgradeKey} from './types';
import {MAX_UPGRADE_LEVEL} from './types';
import {getUpgradeCost} from './engineLogic';

const STORAGE_KEY = 'dead-air-save-v1';

export const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  bestDistance: 0,
  totalKills: 0,
  scrap: 0,
  upgrades: {
    hull: 0,
    weapon: 0,
    boost: 0,
  },
  muted: false,
  clears: 0,
};

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {...DEFAULT_SAVE, upgrades: {...DEFAULT_SAVE.upgrades}};
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      bestScore: Math.max(0, Number(parsed.bestScore) || 0),
      bestDistance: Math.max(0, Number(parsed.bestDistance) || 0),
      totalKills: Math.max(0, Number(parsed.totalKills) || 0),
      scrap: Math.max(0, Number(parsed.scrap) || 0),
      upgrades: {
        hull: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(parsed.upgrades?.hull) || 0)),
        weapon: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(parsed.upgrades?.weapon) || 0)),
        boost: Math.min(MAX_UPGRADE_LEVEL, Math.max(0, Number(parsed.upgrades?.boost) || 0)),
      },
      muted: Boolean(parsed.muted),
      clears: Math.max(0, Number(parsed.clears) || 0),
    };
  } catch {
    return {...DEFAULT_SAVE, upgrades: {...DEFAULT_SAVE.upgrades}};
  }
}

export function persistSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export function purchaseUpgrade(save: SaveData, key: UpgradeKey): SaveData | null {
  const level = save.upgrades[key];
  if (level >= MAX_UPGRADE_LEVEL) return null;
  const cost = getUpgradeCost(key, level);
  if (save.scrap < cost) return null;
  const next: SaveData = {
    ...save,
    scrap: save.scrap - cost,
    upgrades: {
      ...save.upgrades,
      [key]: level + 1,
    },
  };
  persistSaveData(next);
  return next;
}
