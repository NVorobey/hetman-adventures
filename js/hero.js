// Герой: позиція на карті та рух у 8 напрямках.
import { CONFIG, OPTIONS } from './config.js';
import { inBounds, isPassable, terrainAt, cityAt } from './map.js';
import { stepHours, isBridge } from './terrain.js';

// authority — авторитет героя (зростає за перемоги в боях і зі скринь).
export function createHero(x = 0, y = 0, authority = OPTIONS.startAuthority) {
  return {
    x, y,
    authority,
    onShip: false, // герой пливе на кораблі (див. ship.js)
    refusals: 0,
    magic: OPTIONS.startMagic, // магічна сила (10…255): від неї залежить усе, що пов'язано з магією // відмов битися підряд (див. enemies.js refuseBattle)
    facing: 1, // куди дивиться: 1 — праворуч, -1 — ліворуч (змінюється при русі вбік). Не зберігається.
    // Анімація кроку: звідки йдемо і скільки пройдено (0..1). Не зберігається.
    anim: null,
  };
}

export function isMoving(hero) {
  return hero.anim !== null;
}

// Спроба зробити крок на (dx, dy), де dx, dy ∈ {-1, 0, 1}.
// Діагональ дозволена навіть між двома непрохідними клітинками.
// ship — корабель героя { x, y } або null: на ньому герой пливе водою (hero.onShip).
// Повертає { moved, hours?, blocked?, city?, boarded?, landed? }; hours — скільки часу забрав крок.
export function tryMove(hero, map, dx, dy, ship = null) {
  const nx = hero.x + dx, ny = hero.y + dy;
  if (dx) hero.facing = dx; // повертається в бік руху (навіть якщо крок не вдався)
  if (!inBounds(map, nx, ny)) return { moved: false, blocked: null };
  const t = terrainAt(map, nx, ny);
  const go = (extra) => {
    hero.anim = { fromX: hero.x, fromY: hero.y, t: 0 };
    hero.x = nx; hero.y = ny;
    return { moved: true, hours: stepHours(t), city: cityAt(map, nx, ny), ...extra };
  };
  if (hero.onShip) {
    // Пливемо разом з кораблем; мостами (над водою й над піском) корабель теж проходить — так його перетягують суходолом.
    if (t.id === 'water' || isBridge(t.id)) { ship.x = nx; ship.y = ny; return go({}); }
    if (!t.passable) return { moved: false, blocked: t };
    hero.onShip = false; // висадка: корабель лишається біля берега
    return go({ landed: true });
  }
  if (ship && ship.x === nx && ship.y === ny) { hero.onShip = true; return go({ boarded: true }); }
  if (!t.passable) return { moved: false, blocked: t };
  return go({});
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
