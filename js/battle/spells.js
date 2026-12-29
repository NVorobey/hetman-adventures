// Бойові чари героя. Герой не стоїть на полі: чари — окрема дія гравця під час ходу свого загону,
// не більше OPTIONS.battleSpellsPerRound за раунд; хід загону вони не забирають.
// Кількість чар у бою — b.spells (копія запасу героя), витрачене — b.spellsUsed; сила — b.magic (магічна сила героя).
import { OPTIONS } from '../config.js';
import { SPELLS } from '../spells.js';
import { W, H, alive, unitAt, isObstacle, currentUnit, isWild, troopOf, hurt, hpPercent, nameOf, checkOver, isInvulnerable } from './engine.js';

export const BATTLE_SPELLS = SPELLS.filter((s) => s.type === 'battle');
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
const foeSide = (b) => (b.playerSide === 'A' ? 'B' : 'A');

// Чи може гравець зараз чаклувати: хід його керованого загону, ще не чаклував у цьому раунді, і є хоч одні бойові чари.
export const canCast = (b) => {
  const u = currentUnit(b);
  return !!u && !b.over && u.side === b.playerSide && !isWild(u) && castsLeft(b) > 0
    && BATTLE_SPELLS.some((s) => b.spells[s.id] > 0);
};
export const castsLeft = (b) => (b.castRound === b.round ? Math.max(0, OPTIONS.battleSpellsPerRound - b.castsThisRound) : OPTIONS.battleSpellsPerRound);

// Сила чар від магічної сили героя.
export const spellPower = (b, id) => b.magic * ({
  lightning: OPTIONS.spellLightningPerMagic, fireball: OPTIONS.spellFireballPerMagic, livewater: OPTIONS.spellHealPerMagic,
}[id] ?? 0);

// «Розмноження»: загін зростає на магія ÷ 255, але щонайменше на spellCloneMinPercent (10%); подвоюється лише при магії 255. Округлення вниз.
const cloneShare = (magic) => Math.max(OPTIONS.spellCloneMinPercent / 100, Math.min(magic, OPTIONS.maxMagic) / OPTIONS.maxMagic);
const clonePercentGain = (b, u) => Math.floor(u.count * cloneShare(b.magic));

// На кого можна навести чари: ворожі загони або свої.
export function spellTargets(b, id) {
  const sp = BATTLE_SPELLS.find((s) => s.id === id);
  if (!sp) return [];
  if (sp.target === 'enemy') return alive(b, foeSide(b)).filter((u) => !isInvulnerable(u));
  const own = alive(b, b.playerSide).filter((u) => !isInvulnerable(u)); // на невразливого чари не діють
  if (id === 'livewater') return own.filter((u) => u.count < u.startCount || u.hpTop < troopOf(u).hp);
  if (id === 'clone') return own.filter((u) => !troopOf(u).single && clonePercentGain(b, u) > 0);
  return own;
}

// Вільні клітинки для «Перенесення».
export function freeCells(b) {
  const out = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!isObstacle(b, x, y) && !unitAt(b, x, y)) out.push({ x, y });
  return out;
}

function spend(b, id) {
  b.spells[id]--;
  b.spellsUsed[id] = (b.spellsUsed[id] ?? 0) + 1;
  if (b.castRound !== b.round) { b.castRound = b.round; b.castsThisRound = 0; }
  b.castsThisRound++;
}

function zap(b, u, dmg, hits) {
  if (troopOf(u).magicImmune) {
    hits.push({ def: u.id, killed: 0, before: u.count, after: u.count, hp: hpPercent(u), immune: true });
    b.log.push(`${nameOf(b, u)}: чари не діють`);
    return;
  }
  if (u.stone) {
    hits.push({ def: u.id, killed: 0, before: u.count, after: u.count, hp: hpPercent(u), stone: true });
    b.log.push(`${nameOf(b, u)}: кам\u2019яна шкіра — без шкоди`);
    return;
  }
  const before = u.count;
  const killed = hurt(u, dmg);
  hits.push({ def: u.id, killed, before, after: u.count, hp: hpPercent(u) });
  b.log.push(`${nameOf(b, u)}: ${troopOf(u).single ? (u.count ? `здоров\u2019я ${hpPercent(u)}%` : 'переможено!') : `${killed ? `−${killed}` : 'лише поранені'}${u.count ? '' : ' (знищено)'}`}`);
}

// Застосувати чари id до цілі target (загін); для «Перенесення» — ще й клітинка cell. Повертає true, якщо вдалося.
export function castBattleSpell(b, id, target, cell = null) {
  if (!canCast(b) || !(b.spells[id] > 0) || !spellTargets(b, id).includes(target)) return false;
  const sp = BATTLE_SPELLS.find((s) => s.id === id);
  const ev = { type: 'spell', spell: id, at: { x: target.x, y: target.y }, hits: [] };
  if (id === 'leap') {
    if (!cell || isObstacle(b, cell.x, cell.y) || unitAt(b, cell.x, cell.y)) return false;
    spend(b, id);
    ev.move = { unit: target.id, from: { x: target.x, y: target.y }, to: { ...cell } };
    target.x = cell.x; target.y = cell.y;
    b.log.push(`Чари «${sp.name}»: ${nameOf(b, target)} переносяться`);
  } else {
    spend(b, id);
    b.log.push(`Чари «${sp.name}»`);
    if (id === 'lightning') zap(b, target, spellPower(b, id), ev.hits);
    else if (id === 'fireball') {
      ev.area = true;
      for (const u of alive(b, foeSide(b)).filter((v) => cheb(v, target) <= 1)) zap(b, u, spellPower(b, id), ev.hits);
    } else if (id === 'ice') {
      target.skipRound = target.acted || b.opening ? b.round + 1 : b.round;
      b.log.push(`${nameOf(b, target)} скуті кригою: пропустять хід`);
    } else if (id === 'stoneskin') {
      target.stone = true;
      b.log.push(`${nameOf(b, target)}: кам\u2019яна шкіра до свого наступного ходу`);
    } else if (id === 'clone') {
      const gain = clonePercentGain(b, target); // +магія/255 від загону: +100% лише при найбільшій магії
      ev.heal = { unit: target.id, before: target.count, after: target.count + gain, gain };
      target.count += gain;
      b.log.push(`${nameOf(b, target)}: +${gain} нових воїнів${isWild(target) ? ' — загін вийшов з-під контролю!' : ''}`);
    } else if (id === 'livewater') {
      const hp = troopOf(target).hp;
      const total = Math.min(target.startCount * hp, (target.count - 1) * hp + target.hpTop + spellPower(b, id));
      const before = target.count;
      target.count = Math.ceil(total / hp);
      target.hpTop = total - (target.count - 1) * hp;
      ev.heal = { unit: target.id, before, after: target.count, gain: target.count - before };
      b.log.push(`${nameOf(b, target)}: ${target.count > before ? `повернулись +${target.count - before}` : 'рани загоєно'}`);
    }
  }
  b.events.push(ev);
  checkOver(b);
  return true;
}
