// Типи місцевості. Логіка (прохідність, вартість кроку) окремо від вигляду (колір/малюнок).
import { OPTIONS } from './config.js';

// slow — крок на цю клітинку коштує OPTIONS.desertStepHours замість OPTIONS.stepHours.
export const TERRAIN = {
  grass:    { id: 'grass',    name: 'Рівнина', passable: true,  color: '#5e9c45' },
  desert:   { id: 'desert',   name: 'Пустеля', passable: true,  slow: true, color: '#e3b867' },
  bridge:   { id: 'bridge',   name: 'Міст',    passable: true,  color: '#9a6a3c' },
  sandBridge: { id: 'sandBridge', name: 'Міст', passable: true, color: '#9a6a3c' }, // міст через пустелю
  // Мости вздовж (вертикальні): будуються, коли герой стоїть над клітинкою або під нею.
  bridgeV:  { id: 'bridgeV',  name: 'Міст',    passable: true,  color: '#9a6a3c' },
  sandBridgeV: { id: 'sandBridgeV', name: 'Міст', passable: true, color: '#9a6a3c' },
  forest:   { id: 'forest',   name: 'Ліс',     passable: false, color: '#3f7a35' },
  mountain: { id: 'mountain', name: 'Гори',    passable: false, color: '#8a8378' },
  water:    { id: 'water',    name: 'Вода',    passable: false, color: '#2f5f9e' },
};

// Застарілі символи старих карт і збережень: ',' (берег) тепер рівнина.
export const LEGACY_CHARS = { ',': '.' };

// Символи для опису карт текстом.
export const TERRAIN_BY_CHAR = {
  '.': TERRAIN.grass,
  ':': TERRAIN.desert,
  '=': TERRAIN.bridge,
  '#': TERRAIN.sandBridge,
  '|': TERRAIN.bridgeV,
  '!': TERRAIN.sandBridgeV,
  'T': TERRAIN.forest,
  '^': TERRAIN.mountain,
  '~': TERRAIN.water,
};

// Скільки годин коштує крок на клітинку цього типу.
export function stepHours(terrain) {
  return terrain.slow ? OPTIONS.desertStepHours : OPTIONS.stepHours;
}

// Мости: над водою (корабель пропливає під ними) і над піском; h — поперек (схід-захід), v — вздовж.
export const WATER_BRIDGES = ['bridge', 'bridgeV'];
export const BRIDGES = ['bridge', 'bridgeV', 'sandBridge', 'sandBridgeV'];
export const isBridge = (id) => BRIDGES.includes(id);
