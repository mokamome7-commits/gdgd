import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyPlayerDamage,
  calculateKillScore,
  circleOverlap,
  circleRectOverlap,
  computeDifficulty,
  evaluateVictory,
  getComboMultiplier,
  getMaxPlayerHull,
  getUpgradeCost,
  pickEnemyKind,
  shouldSpawnBoss,
  updateHordePressure,
} from './engineLogic';
import {ESCAPE_TARGET_METERS, MAX_PLAYER_HULL, MAX_UPGRADE_LEVEL} from './types';

test('circleOverlap detects hits and misses accurately', () => {
  assert.equal(circleOverlap(0, 0, 10, 15, 0, 6), true);
  assert.equal(circleOverlap(0, 0, 10, 17, 0, 6), false);
  assert.equal(circleOverlap(100, 100, 20, 100, 140, 20), true);
});

test('circleRectOverlap detects wreck collision accurately', () => {
  assert.equal(circleRectOverlap(50, 50, 10, 50, 75, 40, 36), true);
  assert.equal(circleRectOverlap(50, 40, 10, 50, 75, 40, 36), false);
});

test('scoring and combo multipliers scale cleanly and cap at 8x', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(10), 2);
  assert.equal(getComboMultiplier(200), 8);
  assert.equal(calculateKillScore(100, 0, false), 100);
  assert.equal(calculateKillScore(100, 10, false), 200);
  assert.equal(calculateKillScore(100, 10, true), 250);
});

test('difficulty ramp keeps opening approachable and scales multiple knobs', () => {
  const early = computeDifficulty(2, 50);
  const late = computeDifficulty(90, 2500);
  assert.equal(early.spitterChance, 0);
  assert.equal(early.bloaterChance, 0);
  assert.ok(late.spawnInterval < early.spawnInterval);
  assert.ok(late.speedMult > early.speedMult);
  assert.ok(late.hpMult > early.hpMult);
  assert.ok(late.scrollSpeed > early.scrollSpeed);
  assert.ok(late.maxConcurrentAttackers >= early.maxConcurrentAttackers);
  assert.ok(late.maxConcurrentAttackers <= 5);
});

test('pickEnemyKind respects unlocked archetypes', () => {
  const early = computeDifficulty(2, 20);
  assert.equal(pickEnemyKind(0.01, early), 'runner');
  assert.equal(pickEnemyKind(0.99, early), 'runner');

  const late = computeDifficulty(100, 2800);
  assert.equal(pickEnemyKind(0.01, late), 'bloater');
  assert.equal(pickEnemyKind(0.99, late), 'runner');
});

test('boss spawns only once threshold is crossed and none is active', () => {
  assert.equal(shouldSpawnBoss(950, 1000, false), false);
  assert.equal(shouldSpawnBoss(1000, 1000, false), true);
  assert.equal(shouldSpawnBoss(1050, 1000, true), false);
});

test('horde pressure rises on escapes and drops while boosting', () => {
  const raised = updateHordePressure(0.3, 1, false, false, 2);
  assert.ok(raised > 0.3);
  const lowered = updateHordePressure(0.5, 1, true, true, 0);
  assert.ok(lowered < 0.5);
  assert.equal(updateHordePressure(0.98, 1, false, false, 5), 1);
  assert.equal(updateHordePressure(0.05, 5, true, true, 0), 0.04);
});

test('applyPlayerDamage handles shield, boost invulnerability, and defeat cleanly', () => {
  const invulnHit = applyPlayerDamage(3, false, 0.5, false);
  assert.equal(invulnHit.tookHullDamage, false);
  assert.equal(invulnHit.nextHp, 3);

  const boostHit = applyPlayerDamage(3, false, 0, true);
  assert.equal(boostHit.tookHullDamage, false);

  const shieldHit = applyPlayerDamage(3, true, 0, false);
  assert.equal(shieldHit.brokeShield, true);
  assert.equal(shieldHit.nextShield, false);
  assert.equal(shieldHit.nextHp, 3);

  const fatalHit = applyPlayerDamage(1, false, 0, false);
  assert.equal(fatalHit.tookHullDamage, true);
  assert.equal(fatalHit.nextHp, 0);
  assert.equal(fatalHit.isDefeated, true);
});

test('upgrades and victory condition enforce expected bounds', () => {
  assert.equal(getUpgradeCost('hull', 0), 60);
  assert.ok(getUpgradeCost('hull', 2) > getUpgradeCost('hull', 1));
  assert.equal(getUpgradeCost('hull', MAX_UPGRADE_LEVEL), 0);
  assert.equal(getMaxPlayerHull({hull: 10, weapon: 0, boost: 0}), MAX_PLAYER_HULL);
  assert.equal(evaluateVictory('escape', ESCAPE_TARGET_METERS), true);
  assert.equal(evaluateVictory('escape', ESCAPE_TARGET_METERS - 1), false);
  assert.equal(evaluateVictory('endless', ESCAPE_TARGET_METERS + 5000), false);
});
