// Фінал гри: стара карта з усіх частин відкриває Темний континент, а перемога над його володарем завершує гру.
// Тут лише правила й вміст вікна перемоги; вікна відкриває main.js.
import { OPTIONS } from './config.js';
import { DARK_INDEX } from './continents.js';
import { MAP_PIECES } from './villains.js';
import { weeksLeft } from './time.js';
import { formatMoney } from './economy.js';
import { TROOP_BY_ID } from './troops.js';
import { drawSprite } from './sprites.js';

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

const heroImg = typeof Image !== 'undefined' ? new Image() : null;
if (heroImg) heroImg.src = 'assets/hero.png';

// Світанок над узятим Темним замком: герой і його військо.
function drawScene(canvas, army) {
  const g = canvas.getContext('2d'), W = canvas.width, H = canvas.height, ground = H * 0.78;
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
  // замок
  g.fillStyle = '#2a2038';
  const tower = (x, w, h) => {
    g.fillRect(x, ground - h, w, h);
    for (let k = 0; k < 3; k++) g.fillRect(x + k * w * 0.38, ground - h - 8, w * 0.24, 9);
  };
  g.fillRect(sx - 90, ground - 58, 180, 58);
  tower(sx - 104, 38, 92); tower(sx + 66, 38, 92); tower(sx - 26, 52, 128);
  g.fillStyle = '#ffd27a';
  for (const [x, y] of [[-88, 70], [80, 70], [-4, 100]]) g.fillRect(sx + x, ground - y, 8, 13);
  // прапор переможця
  g.fillStyle = '#2a2038'; g.fillRect(sx - 2, ground - 176, 3, 48);
  g.fillStyle = '#f2c230'; g.beginPath(); g.moveTo(sx + 1, ground - 176); g.lineTo(sx + 44, ground - 165); g.lineTo(sx + 1, ground - 153); g.fill();
  g.fillStyle = '#4c7a3a'; g.fillRect(0, ground, W, H - ground);
  g.fillStyle = '#5e9c45'; g.fillRect(0, ground, W, 5);
  // військо позаду, герой попереду
  g.imageSmoothingEnabled = false;
  army.slice(0, 4).forEach((u, i) => drawSprite(g, u.troop, 4 + i * 54, ground - 62, 76));
  g.drawImage(heroImg, W * 0.32, ground - 96, 128, 128);
}

export function buildVictoryView(state) {
  const v = state.victory;
  const root = document.createElement('div');
  root.className = 'victory';
  const canvas = document.createElement('canvas');
  canvas.width = 560; canvas.height = 260;
  const army = state.army.filter((u) => u.inBattle && u.count > 0);
  const paint = () => drawScene(canvas, army);
  if (heroImg.complete) paint(); else heroImg.addEventListener('load', paint, { once: true });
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
