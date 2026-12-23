// Континенти світу. Назви — власні. Кожен наступний — небезпечніший:
// enemyMult множить силу стартових ворогів.
// troops — війська континенту: лише вони трапляються в пірамідках, у ворожих загонах і в гарнізонах лиходіїв.
// dark — Темний континент (фінал): його карту дає лише зібрана стара карта, сувої й чарівники — ні.
// Міст стільки, скільки назв у cities.
// Частки місцевості (від суходолу): forest — ліс, mountain — гори, desert — пустеля.
// land — частка суходолу (інакше OPTIONS.landShare); coastSand — смуга піску такої ширини вздовж моря;
// bays / lakes — скільки невеликих заток і озер прорізати; water — 'bayOrLake': великий залив від моря або озеро всередині, відокремлене від моря гірським перешийком.
export const CONTINENTS = [
  { name: 'Сіверщина', forest: 0.20, mountain: 0.06, desert: 0.03, enemyMult: 1, bays: 3, lakes: 6,
    troops: ['peasants', 'slingers', 'militia', 'archers', 'cossacks', 'dwarves', 'druzhyna'],
    cities: ['Сіверськ', 'Глинськ', 'Остерець', 'Сосновиця', 'Дубовий Яр'] },
  { name: 'Полісся', forest: 0.6, mountain: 0.03, desert: 0.01, enemyMult: 2,
    troops: ['archers', 'lisovyky', 'elves', 'mavkas', 'drowners', 'wolfmen', 'chuhaisters'],
    cities: ['Туманівка', 'Боровичі', 'Озерянськ', 'Вільшанка', 'Чорноліс'] },
  { name: 'Дикий Степ', forest: 0.06, mountain: 0.06, desert: 0.22, enemyMult: 3.5,
    troops: ['cossacks', 'haidamaky', 'horsearchers', 'wolfmen', 'centaurs', 'knights', 'giants'],
    cities: ['Курганськ', 'Ковилівка', 'Вітряки', 'Солонець', 'Січеслав'] },
  { name: 'Високі Гори', forest: 0.12, mountain: 0.5, desert: 0.01, land: 0.78, enemyMult: 5.5,
    troops: ['dwarves', 'opryshky', 'chuhaisters', 'trolls', 'eagles', 'giants', 'cyclopes'],
    cities: ['Полонина', 'Кам\'янець-Верх', 'Смерекове', 'Трембітськ', 'Орлине'] },
  { name: 'Південне Узбережжя', forest: 0.14, mountain: 0.42, desert: 0, coastSand: 2, water: 'bayOrLake', enemyMult: 8,
    troops: ['knights', 'centaurs', 'blacksea', 'giants', 'griffins', 'cyclopes', 'dragons'],
    cities: ['Солоний Порт', 'Мисове', 'Виноградар', 'Скельськ', 'Кримоза'] },
  { name: 'Темний континент', dark: true, forest: 0.2, mountain: 0.26, desert: 0.06, enemyMult: 11,
    troops: ['wolfmen', 'trolls', 'upyri', 'giants', 'mary', 'cyclopes', 'dragons'],
    cities: ['Чорна Гавань', 'Попелище', 'Вороняче'] },
];
export const DARK_INDEX = CONTINENTS.findIndex((c) => c.dark);

export const continentOf = (map) => CONTINENTS[map.index ?? 0];
