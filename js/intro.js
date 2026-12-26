// Вступ для нових гравців: кілька коротких карток (мета, рух, військо, бій, замки).
// Показується сам, коли гра щойно почалася, а гравець його ще не бачив; будь-коли — «Меню» → «Як грати».
// Повертає DOM-вузол для ui.open({ content }). Числа беремо з налаштувань, щоб текст не розходився з грою.
import { OPTIONS } from './config.js';
import { weeksLeft, hoursToNextWeek, HOURS_PER_WEEK } from './time.js';
import { MAP_PIECES, FINAL_VILLAIN } from './villains.js';
import { formatMoney } from './economy.js';
import { drawObject, whenObjectsReady } from './art/objects.js';
import { drawSprite, whenTroopsReady } from './sprites.js';

const SEEN_KEY = 'kb2r.introSeen';
// Сховище може бути недоступне (приватний режим) — тоді вступ просто з'явиться ще раз.
export function markIntroSeen() { try { localStorage.setItem(SEEN_KEY, '1'); } catch { /* не заважаємо грі */ } }
function introSeen() { try { return localStorage.getItem(SEEN_KEY) === '1'; } catch { return false; } }

// Новачок — вступу не бачив і ще не зробив жодного ходу. Хто вже грає зі збереження, того не турбуємо.
export function needsIntro(clock) {
  return !introSeen() && weeksLeft(clock) === OPTIONS.totalWeeks && hoursToNextWeek(clock) === HOURS_PER_WEEK;
}

// --- Малюнки карток: поле 5 × 1,5 клітинки, s — розмір клітинки ---
const SCENE_W = 5, SCENE_H = 1.5;
const squad = (ctx, id, x, s, flip) => drawSprite(ctx, id, x * s, 0.35 * s, s * 1.05, flip);

function drawArrows(ctx, cx, cy, s) {
  ctx.fillStyle = '#ffe9a8'; ctx.strokeStyle = 'rgba(30,22,8,0.8)'; ctx.lineWidth = s * 0.03; ctx.lineJoin = 'round';
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * s * 1.05, cy + Math.sin(a) * s * 0.58);
    ctx.rotate(Math.atan2(Math.sin(a) * 0.55, Math.cos(a) * 1.05));
    ctx.beginPath(); ctx.moveTo(s * 0.14, 0); ctx.lineTo(-s * 0.09, -s * 0.11); ctx.lineTo(-s * 0.09, s * 0.11); ctx.closePath();
    ctx.stroke(); ctx.fill();
    ctx.restore();
  }
}

const SCENES = {
  goal(ctx, s) {
    drawObject(ctx, 'hero', s * 0.45, s * 0.42, s);
    drawObject(ctx, 'castleDark', s * 1.85, s * 0.42, s);
  },
  move(ctx, s) {
    drawArrows(ctx, s * 2.5, s * 0.75, s);
    drawObject(ctx, 'hero', s * 2.19, s * 0.48, s * 0.62);
    drawObject(ctx, 'chest', s * 0.25, s * 0.42, s);
    drawObject(ctx, 'city', s * 3.8, s * 0.42, s);
  },
  army(ctx, s) {
    drawObject(ctx, 'pyramid', s * 0.3, s * 0.42, s);
    ['peasants', 'archers', 'cossacks'].forEach((id, i) => squad(ctx, id, 1.55 + i * 1.05, s, false));
  },
  battle(ctx, s) {
    squad(ctx, 'archers', 0.2, s, false); squad(ctx, 'cossacks', 1.2, s, false);
    squad(ctx, 'dwarves', 2.75, s, true); squad(ctx, 'militia', 3.75, s, true);
  },
  castles(ctx, s) {
    drawObject(ctx, 'city', s * 0.35, s * 0.42, s);
    drawObject(ctx, 'castle', s * 1.75, s * 0.42, s);
  },
};

// --- Тексти ---
const touchScreen = () => window.matchMedia?.('(pointer: coarse)').matches ?? false;

function pages(touch) {
  return [
    { scene: 'goal', title: 'Вітаємо, гетьмане!', points: [
      `Лиходії захопили замки на п\u2019яти континентах, а стоїть за ними ${FINAL_VILLAIN.name}.`,
      `Переможіть ${MAP_PIECES} лиходіїв: у кожного є частина старої карти. Складена карта відкриє шлях до Темного замку.`,
      `На це у вас ${OPTIONS.totalWeeks} тижнів. Час іде, лише коли ви ходите або дієте, тож думайте спокійно.`,
    ] },
    { scene: 'move', title: 'Як ходити', points: [
      touch
        ? 'Торкніться карти в той бік, куди хочете йти, або користуйтеся екранними стрілками. Утримуйте, щоб іти далі.'
        : 'Стрілки або WASD, навскіс — дві стрілки разом. Можна й клацати мишею по карті.',
      'Щоб щось відкрити чи зайти кудись, просто станьте на цю клітинку: місто, пірамідка, скриня.',
      `Ліс, гори й вода пішки непрохідні. ${touch ? 'Кнопка посеред стрілок показує' : 'Клавіша M показує'} всю розвідану карту.`,
    ] },
    { scene: 'army', title: 'Спершу зберіть військо', points: [
      'Шукайте цегляні пірамідки: лише там наймають воїнів. У кожній — свій вид війська.',
      'Авторитет обмежує розмір кожного загону. Він росте від перемог і знахідок, тож наймайте кілька різних видів.',
      `Щотижня ви отримуєте зарплату (спершу ${formatMoney(OPTIONS.baseSalary)}) і платите війську. Не вистачить грошей — загін піде.`,
    ] },
    { scene: 'battle', title: 'Бій', points: [
      'Ідіть на ворога — гра покаже шанси на перемогу. Якщо вони малі, можна відійти.',
      `У бою ${touch ? 'торкніться' : 'клацніть'} світлої клітинки, щоб піти, або ворога, щоб ударити чи вистрілити.`,
      'Поразка — ще не кінець: ви втратите військо й трохи авторитету, але гра триватиме.',
    ] },
    { scene: 'castles', title: 'Міста й замки', points: [
      'У місті візьміть контракт на лиходія: його замок з\u2019явиться на карті.',
      `Для штурму потрібна ще й облогова зброя (${formatMoney(OPTIONS.siegePrice)}) — її теж продають у місті.`,
      'Дорогу перекрили ліс, гори чи вода? Найміть у місті робітників або візьміть корабель.',
    ] },
  ];
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
};

function sceneCanvas(name) {
  const c = el('canvas', 'intro-scene');
  const s = 160; // пікселів на клітинку; розмір на екрані — у css
  c.width = SCENE_W * s; c.height = SCENE_H * s;
  c.setAttribute('aria-hidden', 'true');
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, c.width, c.height); SCENES[name](g, s); };
  whenObjectsReady(paint); whenTroopsReady(paint);
  return c;
}

// onDone — натиснуто «Пропустити» або «Почати гру».
// Усі картки лежать одна на одній, тому вікно має сталу висоту і кнопки не стрибають.
export function buildIntroView({ onDone, doneLabel = 'Почати гру' }) {
  const list = pages(touchScreen());
  const root = el('div', 'intro');
  const deck = el('div', 'intro-deck');
  const cards = list.map((p) => {
    const card = el('section', 'intro-card');
    const ul = el('ul');
    ul.append(...p.points.map((t) => el('li', '', t)));
    card.append(sceneCanvas(p.scene), el('h3', '', p.title), ul);
    return card;
  });
  deck.append(...cards);

  const nav = el('div', 'intro-nav');
  const next = el('button', 'btn', 'Далі'), back = el('button', 'btn intro-ghost', 'Назад');
  const skip = el('button', 'intro-skip', 'Пропустити');
  const count = el('div', 'intro-count');
  count.setAttribute('aria-live', 'polite');
  let at = 0;
  const show = (i) => {
    at = i;
    const last = at === list.length - 1;
    cards.forEach((c, k) => c.classList.toggle('active', k === at));
    back.disabled = at === 0;
    next.textContent = last ? doneLabel : 'Далі';
    skip.style.visibility = last ? 'hidden' : '';
    count.textContent = `${at + 1} з ${list.length}`;
  };
  next.addEventListener('click', () => { if (at === list.length - 1) onDone(); else show(at + 1); });
  back.addEventListener('click', () => show(at - 1));
  skip.addEventListener('click', onDone);
  nav.append(back, count, next);
  root.append(deck, nav, skip);
  show(0);
  return root;
}
