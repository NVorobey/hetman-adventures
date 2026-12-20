// Герой: позиція на карті та рух у 8 напрямках.
import { CONFIG, OPTIONS } from './config.js';
import { inBounds, isPassable, terrainAt, cityAt } from './map.js';
import { stepHours } from './terrain.js';

// authority — авторитет героя (зростає за перемоги в боях і зі скринь).
export function createHero(x = 0, y = 0, authority = OPTIONS.startAuthority) {
  return {
    x, y,
    authority,
    refusals: 0, // відмов битися підряд (див. enemies.js refuseBattle)
    // Анімація кроку: звідки йдемо і скільки пройдено (0..1). Не зберігається.
    anim: null,
  };
}

export function isMoving(hero) {
  return hero.anim !== null;
}

// Спроба зробити крок на (dx, dy), де dx, dy ∈ {-1, 0, 1}.
// Діагональ дозволена навіть між двома непрохідними клітинками.
// Повертає { moved, hours?, blocked?, city? }; hours — скільки часу забрав крок.
export function tryMove(hero, map, dx, dy) {
  const nx = hero.x + dx, ny = hero.y + dy;
  if (!inBounds(map, nx, ny)) return { moved: false, blocked: null };
  if (!isPassable(map, nx, ny)) return { moved: false, blocked: terrainAt(map, nx, ny) };
  hero.anim = { fromX: hero.x, fromY: hero.y, t: 0 };
  hero.x = nx; hero.y = ny;
  return { moved: true, hours: stepHours(terrainAt(map, nx, ny)), city: cityAt(map, nx, ny) };
}

// Просуває анімацію. Повертає true, коли крок щойно завершився.
export function updateHero(hero, dt) {
  if (!hero.anim) return false;
  hero.anim.t += dt / CONFIG.stepDuration;
  if (hero.anim.t >= 1) { hero.anim = null; return true; }
  return false;
}

// Позиція для малювання (у клітинках, дробова під час анімації).
export function heroDrawPos(hero) {
  if (!hero.anim) return { x: hero.x, y: hero.y };
  const k = hero.anim.t;
  return {
    x: hero.anim.fromX + (hero.x - hero.anim.fromX) * k,
    y: hero.anim.fromY + (hero.y - hero.anim.fromY) * k,
  };
}

// Зміна авторитету (не нижче нуля). Повертає нове значення.
export function addAuthority(hero, delta) {
  hero.authority = Math.max(0, hero.authority + delta);
  return hero.authority;
}
