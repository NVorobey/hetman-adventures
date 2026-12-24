// Фінал гри: стара карта з усіх частин відкриває Темний континент, а перемога над його володарем завершує гру.
// Тут лише правила й вміст вікна перемоги; вікна відкриває main.js.
import { drawObject, whenObjectsReady } from './art/objects.js';
import { OPTIONS } from './config.js';
import { DARK_INDEX } from './continents.js';
import { MAP_PIECES } from './villains.js';
import { weeksLeft } from './time.js';
import { formatMoney } from './economy.js';
import { TROOP_BY_ID } from './troops.js';
import { drawSprite, whenTroopsReady } from './sprites.js';

export const oldMapComplete = (hero) => hero.pieces.length >= MAP_PIECES;

// Усі частини зібрано — герой отримує карту Темного континенту. true — щойно відкрито.
export function unlockDark(state) {
  if (!oldMapComplete(state.hero) || state.hero.maps.includes(DARK_INDEX)) return false;
  state.hero.maps.push(DARK_INDEX);
  return true;
}

// Запам'ятовує перемогу (зберігається в грі). Числа фіксуємо на мить перемоги, бо далі можна грати вільно.
export function recordVictory(state) {
  state.victory = {
    weeks: Math.max(1, OPTIONS.totalWeeks - weeksLeft(state.clock) + 1),
    authority: state.hero.authority,
    gold: state.economy.gold,
    magic: state.hero.magic,
    villains: state.hero.pieces.length,
  };
  return state.victory;
}

// Звання за швидкістю: OPTIONS.victoryRanks — [[тижнів не більше, звання], …].
export const victoryRank = (weeks) => OPTIONS.victoryRanks.find(([max]) => weeks <= max)[1];

// Світанок над узятим Темним замком: герой і його військо.
function drawScene(canvas, army) {
  const g = canvas.getContext('2d'), W = 560, H = 260, ground = H * 0.78;
  g.setTransform(2, 0, 0, 2, 0, 0);
  const sky = g.createLinearGradient(0, 0, 0, ground);
  sky.addColorStop(0, '#3a2a5e'); sky.addColorStop(0.55, '#c8605a'); sky.addColorStop(1, '#ffd27a');
  g.fillStyle = sky; g.fillRect(0, 0, W, H);
  // сонце з променями за замком
  const sx = W * 0.72, sy = ground - 26;
  g.fillStyle = 'rgba(255,240,180,0.18)';
  for (let i = 0; i < 9; i++) {
    const a = Math.PI + (i + 0.5) * Math.PI / 9;
    g.beginPath(); g.moveTo(sx, sy);
    g.lineTo(sx + Math.cos(a - 0.07) * W, sy + Math.sin(a - 0.07) * W);
    g.lineTo(sx + Math.cos(a + 0.07) * W, sy + Math.sin(a + 0.07) * W); g.fill();
  }
  g.fillStyle = '#fff0b8'; g.beginPath(); g.arc(sx, sy, 54, 0, Math.PI * 2); g.fill();
  // узятий Темний замок із прапором переможця
  drawObject(g, 'flagOwn', sx - 28, ground - 128, 48);
  drawObject(g, 'castleDark', sx - 135, ground - 78, 90);
  const grass = g.createLinearGradient(0, ground, 0, H);
  grass.addColorStop(0, '#7da044'); grass.addColorStop(1, '#3f6428');
  g.fillStyle = grass; g.fillRect(0, ground, W, H - ground);
  // військо позаду, герой попереду
  army.slice(0, 4).forEach((u, i) => drawSprite(g, u.troop, 2 + i * 52, ground - 66, 92));
  drawObject(g, 'hero', W * 0.32, ground - 96, 128);
}

export function buildVictoryView(state) {
  const v = state.victory;
  const root = document.createElement('div');
  root.className = 'victory';
  const canvas = document.createElement('canvas');
  canvas.width = 1120; canvas.height = 520; // удвічі щільніше за розмітку сцени 560×260
  const army = state.army.filter((u) => u.inBattle && u.count > 0);
  const paint = () => drawScene(canvas, army);
  whenObjectsReady(paint); whenTroopsReady(paint);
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
  root.append(canvas, rank, table);
  if (army.length) {
    const p = document.createElement('div');
    p.className = 'hire-note';
    p.textContent = `Пліч-о-пліч із вами: ${army.map((u) => TROOP_BY_ID[u.troop].name).join(', ')}.`;
    root.append(p);
  }
  return root;
}
