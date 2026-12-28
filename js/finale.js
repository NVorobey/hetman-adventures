// Фінал гри: стара карта з усіх частин відкриває Темний континент, а перемога над його володарем завершує гру.
// Тут лише правила й вміст вікна перемоги; вікна відкриває main.js.
import { OPTIONS } from './config.js';
import { DARK_INDEX } from './continents.js';
import { MAP_PIECES } from './villains.js';
import { weeksLeft } from './time.js';
import { formatMoney } from './economy.js';
import { TROOP_BY_ID, troopWeight } from './troops.js';
import { troopPortrait } from './sprites.js';
import { buildMarch } from './march.js';

export const oldMapComplete = (hero) => hero.pieces.length >= MAP_PIECES;

// Усі частини зібрано — герой отримує карту Темного континенту. true — щойно відкрито.
export function unlockDark(state) {
  if (!oldMapComplete(state.hero) || state.hero.maps.includes(DARK_INDEX)) return false;
  state.hero.maps.push(DARK_INDEX);
  return true;
}

// Усе військо героя (і бойовий склад, і запас): спершу загони в бою, у кожній групі — від найсильнішого.
function heroTroops(army) {
  const power = (u) => troopWeight(u.troop) * u.count;
  return army.filter((u) => u.count > 0)
    .sort((a, b) => !!b.inBattle - !!a.inBattle || power(b) - power(a))
    .map((u) => ({ troop: u.troop, count: u.count }));
}

// Запам'ятовує перемогу (зберігається в грі). Числа фіксуємо на мить перемоги, бо далі можна грати вільно.
export function recordVictory(state) {
  state.victory = {
    weeks: Math.max(1, OPTIONS.totalWeeks - weeksLeft(state.clock) + 1),
    authority: state.hero.authority,
    gold: state.economy.gold,
    magic: state.hero.magic,
    villains: state.hero.pieces.length,
    army: heroTroops(state.army), // ті, хто дійшов до перемоги (втрати останнього бою вже враховано)
  };
  return state.victory;
}

// Звання за швидкістю: OPTIONS.victoryRanks — [[тижнів не більше, звання], …].
export const victoryRank = (weeks) => OPTIONS.victoryRanks.find(([max]) => weeks <= max)[1];

// Перелік усіх воїнів: портрет, назва й кількість кожного загону.
function troopList(army) {
  const title = document.createElement('div');
  title.className = 'victory-army-title';
  title.textContent = 'Пліч-о-пліч із вами';
  const list = document.createElement('ul');
  list.className = 'victory-army';
  for (const u of army) {
    const li = document.createElement('li');
    const name = document.createElement('span'), count = document.createElement('b');
    name.textContent = TROOP_BY_ID[u.troop].name;
    count.textContent = formatMoney(u.count);
    li.append(troopPortrait(u.troop, 40), name, count);
    list.append(li);
  }
  const total = document.createElement('div');
  total.className = 'hire-note';
  total.textContent = `Усього воїнів: ${formatMoney(army.reduce((n, u) => n + u.count, 0))}`;
  return [title, list, total];
}

export function buildVictoryView(state) {
  const v = state.victory;
  const root = document.createElement('div');
  root.className = 'victory';
  const army = v.army ?? heroTroops(state.army); // у давніших перемогах війська не записано — беремо теперішнє
  const rank = document.createElement('div');
  rank.className = 'victory-rank';
  rank.textContent = victoryRank(v.weeks);
  const table = document.createElement('table');
  table.className = 'army-list';
  for (const [name, value] of [
    ['Тижнів у поході', v.weeks], ['Лиходіїв у полоні', v.villains], ['Авторитет', v.authority],
    ['Гроші', v.gold], ['Магічна сила', v.magic],
  ]) {
    const tr = document.createElement('tr');
    for (const t of [name, formatMoney(value)]) { const td = document.createElement('td'); td.textContent = t; tr.append(td); }
    table.append(tr);
  }
  root.append(buildMarch(army), rank, table);
  if (army.length) root.append(...troopList(army));
  return root;
}
