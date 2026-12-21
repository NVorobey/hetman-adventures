// Континенти світу. Назви — власні. Кожен наступний — небезпечніший:
// enemyMult множить силу стартових ворогів, maxTier — найсильніші війська в пірамідках.
// Частки місцевості (від суходолу): forest — ліс, mountain — гори, desert — пустеля.
export const CONTINENTS = [
  { name: 'Сіверщина', forest: 0.20, mountain: 0.06, desert: 0.03, maxTier: 3, enemyMult: 1,
    cities: ['Сіверськ', 'Глинськ', 'Остерець', 'Сосновиця', 'Дубовий Яр'] },
  { name: 'Полісся', forest: 0.32, mountain: 0.04, desert: 0.02, maxTier: 4, enemyMult: 2,
    cities: ['Туманівка', 'Боровичі', 'Озерянськ', 'Вільшанка', 'Чорноліс'] },
  { name: 'Дикий Степ', forest: 0.06, mountain: 0.06, desert: 0.22, maxTier: 5, enemyMult: 3.5,
    cities: ['Курганськ', 'Ковилівка', 'Вітряки', 'Солонець', 'Січеслав'] },
  { name: 'Високі Гори', forest: 0.22, mountain: 0.20, desert: 0.02, maxTier: 5, enemyMult: 5.5,
    cities: ['Полонина', 'Кам\'янець-Верх', 'Смерекове', 'Трембітськ', 'Орлине'] },
  { name: 'Південне Узбережжя', forest: 0.08, mountain: 0.14, desert: 0.22, maxTier: 6, enemyMult: 8,
    cities: ['Солоний Порт', 'Мисове', 'Виноградар', 'Скельськ', 'Кримоза'] },
];

export const continentOf = (map) => CONTINENTS[map.index ?? 0];
