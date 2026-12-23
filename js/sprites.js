// Піксельні спрайти військ 16×16 — власне оформлення, намальоване символами.
// Кожен рядок — 16 символів; '.' — прозоро, решта — колір із pal (спільна палітра + своя для спрайта).
// Спрайт малюється один раз у маленький canvas, далі масштабується без згладжування (чіткі пікселі).

const BASE = {
  k: '#1a1410', // контур
  s: '#e8b48a', // шкіра
  S: '#c98d63', // шкіра в тіні
  e: '#1a1410', // очі
  w: '#f4f1e8', // біле
  m: '#b9c0c8', // метал
  M: '#7d8792', // метал у тіні
  b: '#7a5230', // дерево
  y: '#f2c230', // золото
  r: '#c0322b', // червоне
};

export const SPRITES = {
  peasants: { pal: { h: '#d9b84a', t: '#8a6a3b', p: '#5a4630' }, rows: [
    '................',
    '.....hhhhhh...m.',
    '....hhhhhhhh.m.m',
    '......ssss...m.m',
    '......sese...bbb',
    '......ssss....b.',
    '.....tttttt...b.',
    '....tttttttt..b.',
    '....s.tttt.s.sb.',
    '....s.tttt.ssb..',
    '......tttt....b.',
    '......pppp....b.',
    '......p..p......',
    '......p..p......',
    '.....kk..kk.....',
    '................',
  ] },
  militia: { pal: { h: '#7d8792', t: '#5b6e3a', p: '#4a3a28', l: '#8a6a3b' }, rows: [
    '..............m.',
    '......hhhh...mmm',
    '.....hhhhhh...m.',
    '......ssss....b.',
    '......sese....b.',
    '......ssss....b.',
    '.....tttttt...b.',
    '....tlttttlt..b.',
    '....s.tttt.ssbb.',
    '....s.tttt....b.',
    '......llll....b.',
    '......pppp....b.',
    '......p..p......',
    '......p..p......',
    '.....kk..kk.....',
    '................',
  ] },
  archers: { pal: { h: '#3f6b2e', t: '#4f7d3a', p: '#5a4630', q: '#8a5a2b' }, rows: [
    '.........b......',
    '.....hhh..b.....',
    '....hhhhh..b....',
    '.....ssss..bw...',
    '.....sese..b.w..',
    '.....ssss..b..w.',
    '..q.tttttt.b...w',
    '..qtttttttsb...w',
    '..q.tttt..sb..w.',
    '....tttt...b.w..',
    '....tttt...bw...',
    '....pppp..b.....',
    '....p..p.b......',
    '....p..p........',
    '...kk..kk.......',
    '................',
  ] },
  cossacks: { pal: { h: '#3a2a20', o: '#c0322b', t: '#2f4f9e', p: '#c0322b', c: '#1a1410' }, rows: [
    '......cc........',
    '.....hhhh.......',
    '....hhhhhh......',
    '.....ssss.......',
    '.....sese.....m.',
    '.....kkkk....m..',
    '....tttttt..m...',
    '...tttttttssm...',
    '...s.oooo...y...',
    '...s.tttt.......',
    '.....tttt.......',
    '.....pppp.......',
    '....pp..pp......',
    '....pp..pp......',
    '....kk..kk......',
    '................',
  ] },
  dwarves: { pal: { h: '#7d8792', d: '#b5652b', t: '#8a3a2b', p: '#4a3a28' }, rows: [
    '................',
    '................',
    '......hhhh......',
    '.....hhhhhh..m..',
    '.....ssssss.mMm.',
    '.....sesess..b..',
    '.....dddddd..b..',
    '....ddddddddsb..',
    '...stddddddt.b..',
    '...s.tttttt..b..',
    '.....tttttt.....',
    '.....yyyyyy.....',
    '.....pppppp.....',
    '.....pp..pp.....',
    '....kkk..kkk....',
    '................',
  ] },
  elves: { pal: { h: '#e8d27a', t: '#2e8b57', p: '#3a5a2a', c: '#1f5f3a' }, rows: [
    '..........b.....',
    '.....hhhh..b....',
    '....hhhhhh..b...',
    '...s.ssss.s.bw..',
    '.....sese...b.w.',
    '....hssssh..b..w',
    '....htttth..b..w',
    '...cttttttsb...w',
    '...c.tttt...b.w.',
    '...c.tttt...bw..',
    '...c.tttt..b....',
    '.....pppp.b.....',
    '.....p..p.......',
    '.....p..p.......',
    '....kk..kk......',
    '................',
  ] },
  mavkas: { pal: { h: '#2e7d32', f: '#a5d6a7', t: '#81c784', g: '#c8e6c9' }, rows: [
    '.....f..f.......',
    '....hhhhhh......',
    '...hhhhhhhh.....',
    '...hhssssh......',
    '...hhseseh......',
    '..g.hssssh.g....',
    '.gg.htttth.gg...',
    'ggg.tttttt.ggg..',
    '.gg.tttttt.gg...',
    '..g.tttttt.g....',
    '...tttttttt.....',
    '...tttttttt.....',
    '..tttttttttt....',
    '..t.t.tt.t.t....',
    '................',
    '................',
  ] },
  wolfmen: { pal: { f: '#6d6258', F: '#4a413a', t: '#5a4630', n: '#1a1410' }, rows: [
    '....F......F....',
    '....fF....Ff....',
    '....ffffffff....',
    '...ffwfffwff....',
    '...ffffffffff...',
    '....fffffnnf....',
    '.....ffrrff.....',
    '....ffffffff....',
    '..fffttttttfff..',
    '..ww.tttttt.ww..',
    '.....tttttt.....',
    '.....FFFFFF.....',
    '.....FF..FF.....',
    '.....FF..FF.....',
    '....www..www....',
    '................',
  ] },
  knights: { pal: { h: '#b9c0c8', t: '#2f4f9e', l: '#f2c230', p: '#7d8792' }, rows: [
    '.......r........',
    '......rr........',
    '.....hhhhh......',
    '....hhhhhhh.....',
    '....hkkkkkh.....',
    '....hhhhhhh..m..',
    '...MmmmmmmmM.m..',
    '..tttllltttm.m..',
    '..ttlllllttm.m..',
    '..tttllltttsym..',
    '..ttttltttt..y..',
    '...ttttttt......',
    '....pppppp......',
    '....pp..pp......',
    '...MMM..MMM.....',
    '................',
  ] },
  chuhaisters: { pal: { f: '#e8e2d0', F: '#bdb49a', l: '#4caf50', L: '#2e7d32' }, rows: [
    '..L.l....l.L....',
    '...lLl..lLl.....',
    '....ffffff......',
    '...ffffffff.....',
    '...ffeffeff.....',
    '...ffffffff.....',
    '..FffffffffF....',
    '.ffffffffffff...',
    'ff.ffffffffff...',
    'f..FffffffffF.ff',
    '...ffffffffff.f.',
    '...ffffffffff...',
    '....fff..fff....',
    '....fff..fff....',
    '....FFF..FFF....',
    '................',
  ] },
  centaurs: { pal: { h: '#6b4a2a', H: '#4a321c', t: '#a0522d', c: '#3a2a20' }, rows: [
    '.....cc.....b...',
    '....cccc...b....',
    '....ssss..bw....',
    '....sese.b..w...',
    '....ssss.b...w..',
    '...ttttttb...w..',
    '...ttttttsb.w...',
    '....tttt...bw...',
    '....hhhhhhhhhh..',
    '...hhhhhhhhhhhh.',
    '...hhhhhhhhhhhHH',
    '...hhhhhhhhhhh.H',
    '...hh.hh..hh.hh.',
    '...hh.hh..hh.hh.',
    '...HH.HH..HH.HH.',
    '................',
  ] },
  trolls: { pal: { g: '#6f8f4a', G: '#4f6b33', t: '#6b5a3a' }, rows: [
    '................',
    '.....gggggg.....',
    '....gggggggg....',
    '....gewggweg....',
    '....gggggggg....',
    '....ggwGGwgg....',
    '..gggggggggggg..',
    '.gggggtttgggggb.',
    '.gg.gttttttg.gbb',
    '.gg.gttttttg.bbb',
    '.GG.tttttttt.bb.',
    '....gggggggg....',
    '....ggg..ggg....',
    '....ggg..ggg....',
    '...GGGG..GGGG...',
    '................',
  ] },
  giants: { pal: { h: '#8a5a2b', t: '#7a6a5a', p: '#4a3a28', c: '#5a4630' }, rows: [
    '.....hhhhhh.....',
    '....hhhhhhhh....',
    '....ssssssss....',
    '....sesssses....',
    '....ssssssss....',
    '....hssSSssh....',
    '...hhhhhhhhhh...',
    '..ssttttttttss..',
    '..s.tttttttt.s.b',
    '..s.tttttttt.sbb',
    '..s.cccccccc.bbb',
    '....tttttttt.bb.',
    '....ppp..ppp....',
    '....ppp..ppp....',
    '...kkkk..kkkk...',
    '................',
  ] },
  cyclopes: { pal: { c: '#a3b18a', C: '#7a8a66', t: '#6b4a2a' }, rows: [
    '.....cccccc.....',
    '....cccccccc....',
    '....ccwwwwcc....',
    '....ccwrrwcc....',
    '....ccwwwwcc....',
    '....cccCCccc....',
    '...cccckkcccc...',
    '..cccccccccccc..',
    '.cc.cttttttc.cc.',
    '.cc.cttttttc.cc.',
    '.CC.tttttttt.CC.',
    '....cccccccc....',
    '....ccc..ccc....',
    '....ccc..ccc....',
    '...CCCC..CCCC...',
    '................',
  ] },
  dragons: { pal: { d: '#3f8f3f', D: '#2a6a2a', g: '#9ccc65', f: '#ff7043', F: '#ffd54f' }, rows: [
    '.D............D.',
    '.DD..........DD.',
    '.DDD...dd...DDD.',
    '.DDDD.dwdd.DDDD.',
    '..DDDDddddDDDD..',
    '...DDddddddDD...',
    '....dddFfdddd...',
    '....ddgfFgddd...',
    '...ddggggggdd...',
    '...ddggggggddd..',
    '....dggggggd.dd.',
    '.....dddddd...dd',
    '.....dd..dd....d',
    '.....dd..dd.....',
    '....www..www....',
    '................',
  ] },
};

const cache = new Map();

// Маленький canvas зі спрайтом (кешується). null — спрайта немає.
export function spriteCanvas(id) {
  if (cache.has(id)) return cache.get(id);
  const sp = SPRITES[id];
  if (!sp || typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 16; c.height = 16;
  const g = c.getContext('2d');
  const pal = { ...BASE, ...sp.pal };
  sp.rows.forEach((row, y) => {
    for (let x = 0; x < 16; x++) {
      const col = pal[row[x]];
      if (!col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  });
  cache.set(id, c);
  return c;
}

// Атлас військ: піксель-арт 128×128, 256 кольорів (assets/troops.png, генератор tools/troops-gen.html).
// Клітинки 5×3 у цьому порядку. Поки атлас не завантажився — малюємо старі спрайти 16×16.
export const TROOP_ATLAS = ['peasants', 'militia', 'archers', 'cossacks', 'dwarves', 'elves', 'mavkas', 'wolfmen',
  'knights', 'chuhaisters', 'centaurs', 'trolls', 'giants', 'cyclopes', 'dragons',
  'slingers', 'druzhyna', 'lisovyky', 'drowners', 'haidamaky', 'horsearchers', 'opryshky', 'eagles', 'blacksea', 'upyri', 'griffins', 'mary'];
const ATLAS_CELL = 128;
const atlas = typeof Image !== 'undefined' ? new Image() : null;
if (atlas) atlas.src = 'assets/troops.png';
// Володар Темного замку — окремий спрайт 128×128 (генератор tools/overlord-gen.html).
const overlordImg = typeof Image !== 'undefined' ? new Image() : null;
if (overlordImg) overlordImg.src = 'assets/overlord.png';

// Малює спрайт у квадрат (x, y, size). flip — дзеркально (обличчям ліворуч).
export function drawSprite(ctx, id, x, y, size, flip = false) {
  const i = TROOP_ATLAS.indexOf(id);
  const own = id === 'overlord' && overlordImg?.complete && overlordImg.naturalWidth > 0;
  const fromAtlas = i >= 0 && atlas && atlas.complete && atlas.naturalWidth > 0;
  const c = fromAtlas ? null : own ? overlordImg : spriteCanvas(id);
  if (!fromAtlas && !c) return false;
  const draw = (dx, dy) => {
    if (fromAtlas) ctx.drawImage(atlas, (i % 5) * ATLAS_CELL, Math.floor(i / 5) * ATLAS_CELL, ATLAS_CELL, ATLAS_CELL, dx, dy, size, size);
    else ctx.drawImage(c, dx, dy, size, size);
  };
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (flip) { ctx.translate(x + size, y); ctx.scale(-1, 1); draw(0, 0); }
  else draw(x, y);
  ctx.restore();
  return true;
}

// Портрет війська для вікон (DOM): canvas size×size з атласу; якщо атлас ще вантажиться — домалює після завантаження.
export function troopPortrait(id, size = 48, cls = 'troop-portrait') {
  const c = document.createElement('canvas');
  c.width = size; c.height = size; c.className = cls;
  const paint = () => { const g = c.getContext('2d'); g.clearRect(0, 0, size, size); drawSprite(g, id, 0, 0, size); };
  paint();
  if (atlas && !atlas.complete) atlas.addEventListener('load', paint, { once: true });
  return c;
}

// Палітра для перевірок (див. скрипт перегляду).
export const PALETTE = BASE;
