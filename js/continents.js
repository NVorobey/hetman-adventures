// Континенти світу. Назви — власні. Кожен наступний — небезпечніший:
// enemyMult множить силу стартових ворогів.
// troops — війська континенту: лише вони трапляються в пірамідках, у ворожих загонах і в гарнізонах лиходіїв.
// Частки місцевості (від суходолу): forest — ліс, mountain — гори, desert — пустеля.
export const CONTINENTS = [
  { name: 'Сіверщина', forest: 0.20, mountain: 0.06, desert: 0.03, enemyMult: 1,
    troops: ['peasants', 'militia', 'archers', 'cossacks', 'dwarves'],
    cities: ['Сіверськ', 'Глинськ', 'Остерець', 'Сосновиця', 'Дубовий Яр'] },
  { name: 'Полісся', forest: 0.32, mountain: 0.04, desert: 0.02, enemyMult: 2,
    troops: ['archers', 'elves', 'mavkas', 'wolfmen', 'chuhaisters'],
    cities: ['Туманівка', 'Боровичі', 'Озерянськ', 'Вільшанка', 'Чорноліс'] },
  { name: 'Дикий Степ', forest: 0.06, mountain: 0.06, desert: 0.22, enemyMult: 3.5,
    troops: ['cossacks', 'wolfmen', 'centaurs', 'knights', 'giants'],
    cities: ['Курганськ', 'Ковилівка', 'Вітряки', 'Солонець', 'Січеслав'] },
  { name: 'Високі Гори', forest: 0.22, mountain: 0.20, desert: 0.02, enemyMult: 5.5,
    troops: ['dwarves', 'chuhaisters', 'trolls', 'giants', 'cyclopes'],
    cities: ['Полонина', 'Кам\'янець-Верх', 'Смерекове', 'Трембітськ', 'Орлине'] },
  { name: 'Південне Узбережжя', forest: 0.08, mountain: 0.14, desert: 0.22, enemyMult: 8,
    troops: ['knights', 'centaurs', 'giants', 'cyclopes', 'dragons'],
    cities: ['Солоний Порт', 'Мисове', 'Виноградар', 'Скельськ', 'Кримоза'] },
];

export const continentOf = (map) => CONTINENTS[map.index ?? 0];
