// Чарівники. З'являються випадково (у середньому 2 рази на тиждень) неподалік героя і живуть 7 дій героя.
// Добрий блукає по 1 клітинці (не на клітинку героя) — його треба наздогнати й ступити на нього: дає дар на вибір.
// Злий переслідує героя; дістав — завдає випадкової шкоди. Ходять лише по рівнині.
// Сила дарів і опір шкоді залежать від магічної сили героя (hero.magic, 10…255).
import { OPTIONS } from './config.js';
import { inBounds, cityAt, castleCovering, isTeleport } from './map.js';
import { chestAt, freeTiles } from './chests.js';
import { WORKERS } from './workers.js';
import { CONTINENTS } from './continents.js';

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const rnd = (random, [a, b]) => a + Math.floor(random() * (b - a + 1));

export const wizardAt = (map, x, y) => map.wizards.find((w) => w.x === x && w.y === y) ?? null;

// Чи може чарівник стати на клітинку: лише рівнина, без міст, пірамідок, скринь, ворогів, інших чарівників.
function canStand(map, x, y) {
  if (!inBounds(map, x, y) || map.tiles[y * map.width + x] !== 'grass') return false;
  if (cityAt(map, x, y) || chestAt(map, x, y) || wizardAt(map, x, y) || map.scrolls?.some((s) => s.x === x && s.y === y)
    || castleCovering(map, x, y) || isTeleport(map, x, y)) return false;
  if (map.dwellings.some((d) => d.x === x && d.y === y)) return false;
  if (map.enemies.some((e) => e.x === x && e.y === y)) return false;
  return true;
}

export function scheduleWizard(map, hoursLeft, random = Math.random) {
  map.nextWizardAt = hoursLeft - rnd(random, OPTIONS.wizardEveryHours);
}

export function spawnWizard(map, hero, random = Math.random) {
  const [r0, r1] = OPTIONS.wizardSpawnDistance;
  const spots = freeTiles(map, hero).filter((p) => canStand(map, p.x, p.y) && cheb(p, hero) >= r0 && cheb(p, hero) <= r1);
  if (!spots.length) return null;
  const p = spots[Math.floor(random() * spots.length)];
  const w = { x: p.x, y: p.y, kind: random() < 0.5 ? 'good' : 'bad', life: OPTIONS.wizardLife };
  map.wizards.push(w);
  return w;
}

// Крок до героя по рівнині (пошук у ширину). null — шляху немає.
function stepToward(map, w, hero) {
  const W = map.width, idx = (x, y) => y * W + x;
  const from = new Map([[idx(w.x, w.y), -1]]);
  const q = [idx(w.x, w.y)];
  for (let qi = 0; qi < q.length && qi < 4000; qi++) {
    const c = q[qi], cx = c % W, cy = (c - cx) / W;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy, n = idx(nx, ny);
      if (from.has(n) || !inBounds(map, nx, ny)) continue;
      const isHero = nx === hero.x && ny === hero.y;
      if (!isHero && !canStand(map, nx, ny)) continue;
      from.set(n, c);
      if (isHero) {
        let s = n;
        while (from.get(s) !== idx(w.x, w.y)) s = from.get(s);
        return { x: s % W, y: (s - (s % W)) / W };
      }
      q.push(n);
    }
  }
  return null;
}

// Одна дія героя минула: чарівники ходять і старіють; можливо, з'являється новий.
// Повертає { met: злий чарівник, що дістав героя | null, appeared: новий чарівник | null, gone: [] }.
export function tickWizards(map, hero, hoursLeft, random = Math.random) {
  const res = { met: null, appeared: null, gone: [] };
  const heroOnGrass = map.tiles[hero.y * map.width + hero.x] === 'grass' && !cityAt(map, hero.x, hero.y) && !hero.onShip;
  for (const w of [...map.wizards]) {
    if (w.x === hero.x && w.y === hero.y) continue; // герой щойно ступив на чарівника — зустріч
    w.life--;
    if (w.kind === 'bad') {
      const s = heroOnGrass ? stepToward(map, w, hero) : null;
      if (s && s.x === hero.x && s.y === hero.y) { res.met = w; continue; }
      if (s) { w.x = s.x; w.y = s.y; }
    } else {
      const opts = DIRS.map(([dx, dy]) => ({ x: w.x + dx, y: w.y + dy }))
        .filter((p) => canStand(map, p.x, p.y) && !(p.x === hero.x && p.y === hero.y));
      if (opts.length) Object.assign(w, opts[Math.floor(random() * opts.length)]);
    }
    if (w.life <= 0) { map.wizards.splice(map.wizards.indexOf(w), 1); res.gone.push(w); }
  }
  if (map.nextWizardAt === null) scheduleWizard(map, hoursLeft, random);
  if (hoursLeft <= map.nextWizardAt) {
    res.appeared = spawnWizard(map, hero, random);
    scheduleWizard(map, hoursLeft, random);
  }
  return res;
}

export function removeWizard(map, w) {
  const i = map.wizards.indexOf(w);
  if (i >= 0) map.wizards.splice(i, 1);
}

// --- Дари доброго чарівника ---
// Наступний континент після найдальшого, чия карта у героя (null — карти всіх уже є).
export function nextContinentMap(hero) {
  const next = Math.max(...hero.maps) + 1;
  return next < CONTINENTS.length && !CONTINENTS[next].dark ? next : null;
}

// Перелік дарів. Карта наступного континенту трапляється лише з імовірністю OPTIONS.wizardMapChance.
export function goodGifts(state, random = Math.random) {
  const M = state.hero.magic;
  const next = nextContinentMap(state.hero);
  const map = next !== null && random() < OPTIONS.wizardMapChance
    ? [{ id: 'map', label: `Карта континенту «${CONTINENTS[next].name}»`, note: 'туди можна буде відплисти на кораблі' }] : [];
  return [
    { id: 'authority', label: `Авторитет +${M * 2}` },
    { id: 'gold', label: `Подвоїти гроші (не більше ніж +${(M * OPTIONS.wizardGoldPerMagic).toLocaleString('uk-UA')})` },
    { id: 'magic', label: 'Магічна сила +1', disabled: M >= OPTIONS.maxMagic },
    {
      id: 'workers', label: `Подвоїти робітників одного типу — за ${OPTIONS.wizardWorkersPrice.toLocaleString('uk-UA')} грошинок`,
      disabled: state.economy.gold < OPTIONS.wizardWorkersPrice || !WORKERS.some((w) => state.workers[w.id] > 0),
      note: !WORKERS.some((w) => state.workers[w.id] > 0) ? 'робітників у вас немає' : '',
    },
    ...map,
  ];
}

export function applyGift(state, id) {
  const { hero, economy } = state;
  const M = hero.magic;
  if (id === 'authority') { hero.authority += M * 2; return `Авторитет зріс на ${M * 2}.`; }
  if (id === 'gold') {
    const add = Math.min(economy.gold, M * OPTIONS.wizardGoldPerMagic);
    economy.gold += add; return `Гроші зросли на ${add.toLocaleString('uk-UA')}.`;
  }
  if (id === 'map') {
    const next = nextContinentMap(hero);
    if (next === null) return 'Карти всіх континентів у вас уже є.';
    hero.maps.push(next);
    return `Чарівник подарував карту континенту «${CONTINENTS[next].name}». Тепер туди можна відплисти на кораблі.`;
  }
  if (id === 'magic') {
    hero.magic = Math.min(OPTIONS.maxMagic, M + 1); return `Магічна сила зросла на 1: тепер ${hero.magic}.`;
  }
  return '';
}

// Подвоєння робітників одного типу за плату.
export function doubleWorkers(state, workerId) {
  const n = state.workers[workerId];
  if (!n || state.economy.gold < OPTIONS.wizardWorkersPrice) return 0;
  state.economy.gold -= OPTIONS.wizardWorkersPrice;
  state.workers[workerId] += n;
  return n;
}

// --- Шкода злого чарівника --- Магічна сила дає шанс відбитися (до 50% при 255).
export function badCurse(state, teleport, random = Math.random) {
  const { hero } = state;
  if (random() < hero.magic / OPTIONS.maxMagic / 2) return 'Ваша магічна сила відбила чари злого чарівника!';
  const kinds = ['authority', 'workers', 'teleport'];
  const kind = kinds[Math.floor(random() * kinds.length)];
  if (kind === 'authority') {
    const loss = Math.max(5, Math.round(hero.authority * OPTIONS.wizardAuthorityLoss / 100));
    hero.authority = Math.max(0, hero.authority - loss);
    return `Злий чарівник наклав прокляття: авторитет −${loss}.`;
  }
  if (kind === 'workers') {
    let n = 0;
    for (const w of WORKERS) { const k = Math.ceil(state.workers[w.id] / 2); state.workers[w.id] -= k; n += k; }
    return n ? `Злий чарівник викрав ${n} робітників.` : 'Злий чарівник хотів викрасти робітників, але їх у вас немає.';
  }
  teleport(); // поки один континент — у випадкове місце на цьому
  return 'Злий чарівник переніс вас у незнайоме місце.';
}
