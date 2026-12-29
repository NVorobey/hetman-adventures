// Логіка бою без графіки. Сторони: 'A' — нападник, 'B' — захисник.
// Бій іде раундами, спільними для обох сторін: кожен загін ходить раз за раунд. Сторони чергуються
// (загін A, загін B, загін A…), а коли в однієї всі вже походили, решта загонів іншої ходить підряд.
// Гравець може вибрати, який із загонів, що ще не ходили в цьому раунді, ходить зараз (selectUnit).
import { OPTIONS } from '../config.js';
import { TROOP_BY_ID } from '../troops.js';

export const W = 8, H = 6;
const key = (x, y) => `${x},${y}`;
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

// Рядки для розстановки до 5 загонів (по центру).
const ROWS = [2, 3, 1, 4, 0, 5];

// squadsA / squadsB: [{ troop, count, cap? }]; cap — скільки солдатів загону слухаються героя (авторитет ÷ вага).
// Якщо count > cap, загін некерований: ходить сам і може атакувати будь-кого, навіть своїх.
// playerSide: 'A' | 'B' — за кого грає людина.
export function createBattle(squadsA, squadsB, playerSide, random = Math.random) {
  const b = {
    units: [], obstacles: new Set(), playerSide, random,
    nextSide: 'A', current: null, log: [], over: null, round: 0,
    spells: {}, spellsUsed: {}, magic: 0, castRound: -1, // бойові чари героя (див. battle/spells.js)
    aloneSince: { A: null, B: null }, // з якого раунду невразливі, лишившись самі, не завдають шкоди (див. canFightOn)
    events: [], // для анімації: { type: 'move' | 'hit' | 'regen', … } — екран бою забирає й програє їх
  };
  const place = (squads, side, x) => {
    squads.forEach((s, i) => {
      const t = TROOP_BY_ID[s.troop];
      b.units.push({
        id: b.units.length, side, troop: s.troop, count: s.count, startCount: s.count,
        hpTop: t.hp, x, y: ROWS[i], shots: t.shots ?? 0, retaliated: false, defending: false, acted: false, cap: s.cap ?? null,
      });
    });
  };
  place(squadsA, 'A', 0);
  place(squadsB, 'B', W - 1);
  // Перешкоди в середніх колонках.
  const n = 2 + Math.floor(random() * 4);
  for (let i = 0; i < n * 3 && b.obstacles.size < n; i++) {
    const x = 2 + Math.floor(random() * (W - 4)), y = Math.floor(random() * H);
    b.obstacles.add(key(x, y));
  }
  // Нападник б'є першим: на початку бою всі його загони ходять один раз раніше за захисника.
  b.opening = true;
  nextTurn(b);
  return b;
}

export const troopOf = (u) => TROOP_BY_ID[u.troop];
export const alive = (b, side) => b.units.filter((u) => u.count > 0 && (!side || u.side === side));
export const unitAt = (b, x, y) => b.units.find((u) => u.count > 0 && u.x === x && u.y === y) ?? null;
const inField = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const free = (b, x, y) => inField(x, y) && !b.obstacles.has(key(x, y)) && !unitAt(b, x, y);
export const isObstacle = (b, x, y) => b.obstacles.has(key(x, y));
export const currentUnit = (b) => b.units[b.current] ?? null;
export const isWild = (u) => u.cap !== null && u.count > u.cap;
// Чи можна загону att бити target: ворога — завжди, свого — лише якщо хтось із двох некерований
// (некеровані б'ють будь-кого, а слухняні загони можуть бити своїх некерованих).
export const canTarget = (att, target) => target !== att && (target.side !== att.side || isWild(att) || isWild(target));
const enemySide = (s) => (s === 'A' ? 'B' : 'A');

// Крижані кайдани: загін пропускає хід у раунді skipRound і до того не відповідає на удари.
export const isIced = (b, u) => u.skipRound != null && u.skipRound >= b.round;

function startTurn(u) {
  u.retaliated = false; // відповідь — раз між власними ходами
  u.defending = false;
  u.stone = false; // кам'яна шкіра діє до наступного ходу загону
  u.movesLeft = troopOf(u).speed;
}

function nextTurn(b) {
  const waiting = (side) => alive(b, side).filter((u) => !u.acted && u.skipRound !== b.round);
  const newRound = () => { for (const u of b.units) u.acted = false; b.round++; };
  let side = b.nextSide;
  if (b.opening) {
    side = 'A';
    if (!waiting('A').length) { b.opening = false; newRound(); side = 'B'; } // далі — звичайні раунди
  } else {
    if (!waiting('A').length && !waiting('B').length) newRound();
    if (!waiting(side).length) side = enemySide(side); // ця сторона вже вся походила — решта іншої ходить підряд
  }
  const u = waiting(side)[0];
  b.current = u.id;
  b.nextSide = enemySide(side);
  startTurn(u);
}

// Загони, якими гравець може походити замість поточного: свої, живі, керовані, ще не ходили в цьому раунді.
export function selectable(b) {
  const u = currentUnit(b);
  if (!u || b.over || u.side !== b.playerSide) return [];
  if (hasMoved(u)) return [];
  return alive(b, u.side).filter((v) => !v.acted && !isWild(v) && v.skipRound !== b.round);
}

export function selectUnit(b, v) {
  const u = currentUnit(b);
  if (v === u || !selectable(b).includes(v) || isWild(u) || hasMoved(u)) return false;
  b.current = v.id;
  startTurn(v);
  return true;
}

export const isInvulnerable = (u) => !!troopOf(u).invulnerable;

// Чи може сторона битися далі. Невразливого воїна не здолати, тож, лишившись на полі сам, він воює, доки завдає шкоди;
// якщо OPTIONS.invulnerableIdleRounds раундів поспіль лише чекає (або скінчилися постріли) — відходить неушкодженим.
// Шкода скінченна, тож бій завжди завершується.
function canFightOn(b, side) {
  const own = alive(b, side);
  if (!own.length) return false;
  if (!own.every(isInvulnerable)) { b.aloneSince[side] = null; return true; }
  b.aloneSince[side] ??= b.round;
  return own.some((u) => u.shots > 0) && b.round - b.aloneSince[side] < OPTIONS.invulnerableIdleRounds;
}

// Чи скінчився бій (котрась сторона знищена або відійшла). Повертає true, якщо так.
export function checkOver(b) {
  if (!alive(b, 'A').length) b.over = { winner: 'B' };
  else if (!alive(b, 'B').length) b.over = { winner: 'A' };
  else for (const side of ['A', 'B']) {
    if (b.over || canFightOn(b, side)) continue;
    b.over = { winner: enemySide(side) };
    b.log.push(`${nameOf(b, alive(b, side)[0])} лишився сам і відходить неушкодженим`);
  }
  return !!b.over;
}

function endTurn(b) {
  const u = currentUnit(b);
  if (u) u.acted = true;
  if (!checkOver(b)) nextTurn(b);
}

// Клітинки, куди загін може піти: Map("x,y" → відстань).
export function reachable(b, u) {
  const t = troopOf(u);
  const steps = u.movesLeft ?? t.speed; // кроків, що лишились у цьому ході
  const out = new Map();
  if (t.fly) {
    // Літаючі не обмежені радіусом: переліт у будь-яку вільну клітинку коштує 1 крок.
    // Зі швидкістю 1 після перельоту хід завершується (вдарити можна лише з місця або кроком на сусідню).
    if (steps < 1) return out;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (cheb(u, { x, y }) > 0 && free(b, x, y)) out.set(key(x, y), 1);
    }
    return out;
  }
  const q = [[u.x, u.y, 0]];
  const seen = new Set([key(u.x, u.y)]);
  while (q.length) {
    const [x, y, d] = q.shift();
    if (d >= steps) continue;
    for (const [dx, dy] of DIRS) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (seen.has(k) || !free(b, nx, ny)) continue;
      seen.add(k); out.set(k, d + 1); q.push([nx, ny, d + 1]);
    }
  }
  return out;
}

export const adjacentEnemies = (b, u) => alive(b, enemySide(u.side)).filter((e) => cheb(u, e) === 1);

// Стрілець може стріляти, якщо є стріли і жоден ворог не стоїть поруч.
export const canShoot = (b, u) => !!troopOf(u).shots && u.shots > 0 && adjacentEnemies(b, u).length === 0;

// Чи може загін вистрілити саме в цю ціль. Впритул не стріляють: сусіднього некерованого свого б'ють врукопаш
// (сам він стріляти по ворогах не заважає).
export const canShootAt = (b, u, target) => canTarget(u, target) && cheb(u, target) > 1
  && (isWild(u) ? wildCanShoot(b, u) : canShoot(b, u));

// Звідки загін може атакувати ворога врукопаш: поточна клітинка або досяжна сусідня. null — не дістає.
export function meleeFrom(b, u, enemy, reach = reachable(b, u)) {
  if (cheb(u, enemy) === 1) return { x: u.x, y: u.y };
  const t = troopOf(u);
  if (t.fly && t.speed <= 1) { // повільний літун: переліт завершує хід, тож атакує лише з сусідньої клітинки
    reach = new Map([...reach].filter(([k]) => { const [x, y] = k.split(',').map(Number); return cheb(u, { x, y }) <= 1; }));
  }
  let best = null, bestD = Infinity;
  for (const [dx, dy] of DIRS) {
    const x = enemy.x + dx, y = enemy.y + dy, d = reach.get(key(x, y));
    if (d !== undefined && d < bestD) { best = { x, y }; bestD = d; }
  }
  return best;
}

function damage(b, att, def, ranged) {
  const ta = troopOf(att), td = troopOf(def);
  const [mn, mx] = ranged ? ta.shot : ta.dmg;
  let per = mn + b.random() * (mx - mn);
  if (ta.exact) return Math.max(1, Math.round(att.count * per));
  if (!ranged && ta.shots && !ta.thrower) per /= 2; // стрільці врукопаш слабші (метальники каміння — ні)
  const defense = td.def * (def.defending ? 1.5 : 1);
  const mod = Math.min(3, Math.max(0.3, 1 + 0.1 * (ta.att - defense)));
  return Math.max(1, Math.round(att.count * per * mod));
}

// Наносить шкоду; повертає кількість загиблих.
export function hurt(def, dmg) {
  const hp = troopOf(def).hp;
  const total = (def.count - 1) * hp + def.hpTop - dmg;
  const before = def.count;
  if (total <= 0) { def.count = 0; def.hpTop = 0; return before; }
  def.count = Math.ceil(total / hp);
  def.hpTop = total - (def.count - 1) * hp;
  return before - def.count;
}

// У журналі ворожі загони позначаємо, щоб не плутати однакові війська.
export const nameOf = (b, u) => `${troopOf(u).name}${u.side === b.playerSide ? '' : ' (ворог)'}`;

// Для володаря-одинака дієслова в однині, а замість «поранені» — скільки здоров'я лишилось.
export const verb = (u, many, one) => (troopOf(u).single ? one : many);
export const hpPercent = (u) => Math.max(1, Math.round(((u.count - 1) * troopOf(u).hp + u.hpTop) / (u.startCount * troopOf(u).hp) * 100));

// Втрати загону словами: для журналу.
const lossText = (def, killed) => (troopOf(def).single ? (def.count ? `здоров\u2019я ${hpPercent(def)}%` : 'переможено!')
  : `${killed ? `−${killed}` : 'лише поранені'}${def.count ? '' : ' (знищено)'}`);

// Клітинки, які зачіпає вибух міни в (x, y), крім самої цілі. Загони на них (і свої) дістають troop.splash шкоди.
export const inBlast = (at, c) => cheb(at, c) === 1;

// Вибух міни зачіпає всі загони довкола цілі — ворожі й свої. Дописує втрати в подію влучання (для анімації) і в журнал.
function splash(b, att, target, event) {
  const lines = [];
  event.splash = [];
  for (const v of alive(b)) {
    if (v === att || !inBlast(target, v)) continue;
    const before = v.count, safe = isInvulnerable(v) || !!v.stone, wasWild = isWild(v);
    const killed = safe ? 0 : hurt(v, troopOf(att).splash);
    event.splash.push({ def: v.id, killed, before, after: v.count, hp: isInvulnerable(v) ? 100 : hpPercent(v), stone: safe });
    lines.push(`${nameOf(b, v)} ${safe ? 'без шкоди' : lossText(v, killed)}`);
    if (!safe) b.aloneSince[att.side] = null;
    if (wasWild && v.count > 0 && !isWild(v)) lines.push(`${nameOf(b, v)} знову слухаються героя`);
  }
  if (lines.length) b.log.push(`Вибух зачепив: ${lines.join('; ')}`);
}

function strike(b, att, def, ranged) {
  if (isInvulnerable(def)) {
    b.events.push({ type: 'hit', att: att.id, def: def.id, ranged, killed: 0, before: def.count, after: def.count, hp: 100, stone: true });
    b.log.push(`${nameOf(b, att)} ${ranged ? verb(att, 'стріляють у', 'стріляє у') : verb(att, 'б\u2019ють', 'б\u2019є')} ${nameOf(b, def)}: невразливий`);
    return 0;
  }
  if (def.stone) { // кам'яна шкіра: удар не шкодить
    b.events.push({ type: 'hit', att: att.id, def: def.id, ranged, killed: 0, before: def.count, after: def.count, hp: hpPercent(def), stone: true });
    b.log.push(`${nameOf(b, att)} ${ranged ? verb(att, 'стріляють у', 'стріляє у') : verb(att, 'б\u2019ють', 'б\u2019є')} ${nameOf(b, def)}: кам\u2019яна шкіра — без шкоди`);
    return 0;
  }
  const dmg = damage(b, att, def, ranged);
  b.aloneSince[att.side] = null;
  const wasWild = isWild(def);
  const before = def.count;
  const killed = hurt(def, dmg);
  b.events.push({ type: 'hit', att: att.id, def: def.id, ranged, killed, before, after: def.count, hp: hpPercent(def) });
  b.log.push(`${nameOf(b, att)} ${ranged ? verb(att, 'стріляють у', 'стріляє у') : verb(att, 'б\u2019ють', 'б\u2019є')} ${nameOf(b, def)}: `
    + lossText(def, killed));
  if (wasWild && def.count > 0 && !isWild(def)) b.log.push(`${nameOf(b, def)} знову слухаються героя`);
  return killed;
}

// Регенерація (потопельники, упирі): загін поповнюється, коли знищив ворожий загін
// або вбив щонайменше OPTIONS.regenSignificant частку ворожого загону, не втративши жодного свого.
// Приріст — OPTIONS.regenShare від здоров'я вбитих, переведеного у воїнів цього загону; не більше ніж regenCap × початкова кількість.
function regenerate(b, u, killed, victim, destroyed, before, lostOwn) {
  if (!troopOf(u).regen || u.count <= 0 || killed <= 0) return;
  if (!destroyed && !(killed >= Math.max(1, Math.ceil(before * OPTIONS.regenSignificant)) && lostOwn === 0)) return;
  const cap = Math.ceil(u.startCount * OPTIONS.regenCap);
  const gain = Math.min(cap - u.count, Math.floor(killed * troopOf(victim).hp * OPTIONS.regenShare / troopOf(u).hp));
  if (gain <= 0) return;
  b.events.push({ type: 'regen', unit: u.id, gain, before: u.count, after: u.count + gain });
  u.count += gain;
  b.log.push(`${nameOf(b, u)}: загін поповнився (+${gain})`);
}

// Шлях піших від їхньої клітинки до (x, y) найкоротшими кроками (для анімації). Літаючі — просто [звідки, куди].
function pathTo(b, u, x, y) {
  if (troopOf(u).fly) return [{ x: u.x, y: u.y }, { x, y }];
  const prev = new Map([[key(u.x, u.y), null]]);
  const q = [[u.x, u.y]];
  while (q.length) {
    const [cx, cy] = q.shift();
    if (cx === x && cy === y) break;
    for (const [dx, dy] of DIRS) {
      const nx = cx + dx, ny = cy + dy, k = key(nx, ny);
      if (prev.has(k) || !free(b, nx, ny)) continue;
      prev.set(k, [cx, cy]); q.push([nx, ny]);
    }
  }
  const path = [];
  for (let p = [x, y]; p; p = prev.get(key(p[0], p[1]))) path.unshift({ x: p[0], y: p[1] });
  return path.length ? path : [{ x: u.x, y: u.y }, { x, y }];
}
function moveEvent(b, u, x, y) {
  if (u.x === x && u.y === y) return;
  b.events.push({ type: 'move', unit: u.id, path: pathTo(b, u, x, y), fly: !!troopOf(u).fly });
}

// --- Дії поточного загону ---
// keepTurn — для гравця: стрілець зі стрілами, у якого лишився хоч 1 крок, може ще стріляти
// (або йти/бити далі). Комп'ютер після руху завжди передає хід.
export function actMove(b, x, y, keepTurn = false) {
  const u = currentUnit(b);
  const d = reachable(b, u).get(key(x, y));
  if (d === undefined) return false;
  moveEvent(b, u, x, y);
  u.x = x; u.y = y;
  u.movesLeft = (u.movesLeft ?? troopOf(u).speed) - d;
  b.log.push(`${nameOf(b, u)} ${verb(u, 'переходять', 'переходить')}`);
  if (keepTurn && canContinue(u)) return true;
  endTurn(b);
  return true;
}

// Чи може загін після руху ще діяти в цьому ході (лише стрільці з пострілами й кроками).
export const canContinue = (u) => !!troopOf(u).shots && u.shots > 0 && u.movesLeft >= 1;
// Загін уже рушив у цьому ході (тоді переключитися на інший загін не можна).
export const hasMoved = (u) => u.movesLeft !== undefined && u.movesLeft < troopOf(u).speed;

export function actAttack(b, enemy) {
  const u = currentUnit(b);
  const from = meleeFrom(b, u, enemy);
  if (!from || !canTarget(u, enemy)) return false;
  moveEvent(b, u, from.x, from.y);
  u.x = from.x; u.y = from.y;
  const uBefore = u.count, eBefore = enemy.count;
  const killed = strike(b, u, enemy, false);
  let back = 0;
  // Відповідь на удар — раз між власними ходами, а riposte відповідає щоразу.
  if (enemy.count > 0 && (!enemy.retaliated || troopOf(enemy).riposte) && !isIced(b, enemy)) { enemy.retaliated = true; back = strike(b, enemy, u, false); }
  regenerate(b, u, killed, enemy, enemy.count === 0, eBefore, uBefore - u.count);
  if (back) regenerate(b, enemy, back, u, u.count === 0, u.count + back, killed);
  endTurn(b);
  return true;
}

export function actShoot(b, enemy) {
  const u = currentUnit(b);
  if (!canShootAt(b, u, enemy)) return false;
  u.shots--;
  strike(b, u, enemy, true);
  if (troopOf(u).splash) splash(b, u, enemy, b.events.at(-1));
  endTurn(b);
  return true;
}

// Чи може загін покласти міну в порожню клітинку (x, y): лише той, чий постріл вибухає (splash), і не впритул.
export const canBombard = (b, u, x, y) => !!troopOf(u).splash && canShoot(b, u) && inField(x, y) && cheb(u, { x, y }) > 1 && !unitAt(b, x, y);

// Постріл у порожню клітинку: сусіднім загонам дістається від вибуху, як і при влучанні в ціль.
export function actBombard(b, x, y) {
  const u = currentUnit(b);
  if (!canBombard(b, u, x, y)) return false;
  u.shots--;
  const event = { type: 'blast', att: u.id, at: { x, y } };
  b.events.push(event);
  b.log.push(`${nameOf(b, u)} стріляє в порожню клітинку`);
  splash(b, u, event.at, event);
  endTurn(b);
  return true;
}

export function actWait(b) { b.log.push(`${nameOf(b, currentUnit(b))} ${verb(currentUnit(b), 'чекають', 'чекає')}`); endTurn(b); }
// Завершити хід достроково: усі свої загони, що ще не ходили в цьому раунді, пропускають хід.
export function actEndTurn(b) {
  const u = currentUnit(b);
  const skipped = alive(b, u.side).filter((v) => !v.acted);
  const n = skipped.length, word = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'загони' : 'загонів';
  b.log.push(n > 1 ? `Хід завершено: ${n} ${word} пропускають` : `${nameOf(b, u)} ${verb(u, 'чекають', 'чекає')}`);
  for (const v of skipped) if (v !== u) v.acted = true;
  endTurn(b);
}
export function actDefend(b) {
  const u = currentUnit(b);
  b.log.push(`${nameOf(b, u)} ${verb(u, 'захищаються', 'захищається')}`);
  endTurn(b);
  u.defending = true; // після endTurn, бо nextTurn скидає прапорець лише загону, що ходить
}

// --- Комп'ютер ---
const value = (u) => troopOf(u).price * u.count;

// Некерований загін: стріляє чи б'є випадковий загін (свій чи чужий), інакше йде до випадкового.
const wildCanShoot = (b, u) => !!troopOf(u).shots && u.shots > 0 && !alive(b).some((v) => v !== u && cheb(u, v) === 1);
function wildAct(b, u) {
  const others = alive(b).filter((v) => v !== u);
  const pick = (list) => list[Math.floor(b.random() * list.length)];
  b.log.push(`${nameOf(b, u)} не слухаються наказів!`);
  if (wildCanShoot(b, u)) return actShoot(b, pick(others));
  const reach = reachable(b, u);
  const targets = others.filter((v) => meleeFrom(b, u, v, reach));
  if (targets.length) return actAttack(b, pick(targets));
  const goal = pick(others);
  let best = null, bestD = cheb(u, goal);
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = cheb({ x, y }, goal);
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  return best ? actMove(b, best.x, best.y) : actWait(b);
}

export function aiAct(b) {
  const u = currentUnit(b);
  if (isWild(u)) return wildAct(b, u);
  // Спершу б'ють тих, кого можна поранити. Невразливого — лише коли до інших за цей хід не дістати (він дає здачі);
  // постріли на нього не витрачають: стрільці теж підступають, щоб не дати йому стріляти.
  const all = alive(b, enemySide(u.side)), soft = all.filter((v) => !isInvulnerable(v));
  const foes = soft.length ? soft : all;
  if (soft.length && canShoot(b, u)) {
    return actShoot(b, foes.reduce((a, e) => (value(e) > value(a) ? e : a)));
  }
  const reach = reachable(b, u);
  const targets = foes.filter((e) => meleeFrom(b, u, e, reach));
  if (targets.length) return actAttack(b, targets.reduce((a, e) => (value(e) > value(a) ? e : a)));
  const tough = all.find((e) => isInvulnerable(e) && meleeFrom(b, u, e, reach));
  if (tough) return actAttack(b, tough);
  return approach(b, u, foes, reach);
}

// Іти до найближчого ворога; ближче не підійти — чекати.
function approach(b, u, foes, reach = reachable(b, u)) {
  let best = null, bestD = Infinity;
  for (const k of reach.keys()) {
    const [x, y] = k.split(',').map(Number);
    const d = Math.min(...foes.map((e) => cheb({ x, y }, e)));
    if (d < bestD) { bestD = d; best = { x, y }; }
  }
  if (best && bestD < Math.min(...foes.map((e) => cheb(u, e)))) return actMove(b, best.x, best.y);
  return actWait(b);
}

// Результат для армії: [{ troop, count }] загонів сторони, що вижили (у порядку на полі).
export const survivors = (b, side) => b.units.filter((u) => u.side === side).map((u) => ({ troop: u.troop, count: u.count }));
