// Континенти світу. Назви — власні. Кожен наступний — небезпечніший:
// enemyMult множить силу стартових ворогів.
// troops — війська континенту: лише вони трапляються в пірамідках, у ворожих загонах і в гарнізонах лиходіїв.
// Частки місцевості (від суходолу): forest — ліс, mountain — гори, desert — пустеля.
// land — частка суходолу (інакше OPTIONS.landShare); coastSand — смуга піску такої ширини вздовж моря;
// mountainGrain — 'fine': гори дрібними пасмами з проходами; water — 'bayOrLake': великий залив від моря або озеро всередині, відокремлене від моря гірським перешийком.
export const CONTINENTS = [
  { name: 'Сіверщина', forest: 0.20, mountain: 0.06, desert: 0.03, enemyMult: 1,
    troops: ['peasants', 'militia', 'archers', 'cossacks', 'dwarves'],
    cities: ['Сіверськ', 'Глинськ', 'Остерець', 'Сосновиця', 'Дубовий Яр'] },
  { name: 'Полісся', forest: 0.6, mountain: 0.03, desert: 0.01, enemyMult: 2,
    troops: ['archers', 'elves', 'mavkas', 'wolfmen', 'chuhaisters'],
    cities: ['Туманівка', 'Боровичі', 'Озерянськ', 'Вільшанка', 'Чорноліс'] },
  { name: 'Дикий Степ', forest: 0.06, mountain: 0.06, desert: 0.22, enemyMult: 3.5,
    troops: ['cossacks', 'wolfmen', 'centaurs', 'knights', 'giants'],
    cities: ['Курганськ', 'Ковилівка', 'Вітряки', 'Солонець', 'Січеслав'] },
  { name: 'Високі Гори', forest: 0.12, mountain: 0.5, desert: 0.01, land: 0.68, enemyMult: 5.5,
    troops: ['dwarves', 'chuhaisters', 'trolls', 'giants', 'cyclopes'],
    cities: ['Полонина', 'Кам\'янець-Верх', 'Смерекове', 'Трембітськ', 'Орлине'] },
  { name: 'Південне Узбережжя', forest: 0.14, mountain: 0.42, desert: 0, coastSand: 2, water: 'bayOrLake', mountainGrain: 'fine', enemyMult: 8,
    troops: ['knights', 'centaurs', 'giants', 'cyclopes', 'dragons'],
    cities: ['Солоний Порт', 'Мисове', 'Виноградар', 'Скельськ', 'Кримоза'] },
];

export const continentOf = (map) => CONTINENTS[map.index ?? 0];
