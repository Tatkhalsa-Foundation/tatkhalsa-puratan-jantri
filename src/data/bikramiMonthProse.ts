export interface BikramiMonthProse {
  seasonEn: string;
  seasonPa: string;
  barahMahaRefEn: string;
  barahMahaRefPa: string;
  barahMahaOpeningPa: string;
  barahMahaOpeningTranslit: string;
}

/**
 * Lazy-loaded Barah Maha Majh quotes and season labels separated from core
 * `sambatData.ts` so the initial mobile calendar bundle stays lean.
 */
export const BIKRAMI_MONTH_PROSE: readonly BikramiMonthProse[] = [
  {
    seasonEn: 'Spring Blossom (Basant)',
    seasonPa: 'ਬਸੰਤ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 133',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੩',
    barahMahaOpeningPa: 'ਚੇਤਿ ਗੋਵਿੰਦੁ ਅਰਾਧੀਐ ਹੋਵੈ ਅਨੰਦੁ ਘਣਾ ॥',
    barahMahaOpeningTranslit: 'Chet Govind araadheeai hovai anand ghanaa.',
  },
  {
    seasonEn: 'Harvest & Renewal',
    seasonPa: 'ਵਾਢੀ ਅਤੇ ਖ਼ਾਲਸਾ ਸਾਜਨਾ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 133',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੩',
    barahMahaOpeningPa: 'ਵੈਸਾਖਿ ਧੀਰਨਿ ਕਿਉ ਵਾਢੀਆ ਜਿਨਾ ਪ੍ਰੇਮ ਬਿਛੋਹੁ ॥',
    barahMahaOpeningTranslit: 'Vaisaakh dheeran kio vaadheeaa jinaa prem bichhoh.',
  },
  {
    seasonEn: 'Early Summer (Grisham)',
    seasonPa: 'ਗ੍ਰੀਖਮ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 134',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੪',
    barahMahaOpeningPa: 'ਮਾਹਿ ਜੇਠਿ ਹਰਿ ਪ੍ਰਭੁ ਮਿਲੈ ਤਿਸੁ ਆਗੈ ਨਿਵਿ ਲਾਗਉ ॥',
    barahMahaOpeningTranslit: 'Maah Jeth Har Prabh milai tis aagai niv laagau.',
  },
  {
    seasonEn: 'Peak Summer Heat',
    seasonPa: 'ਤਪਦੀ ਗਰਮੀ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 134',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੪',
    barahMahaOpeningPa: 'ਆਸਾੜੁ ਤਪੰਦਾ ਤਿਸੁ ਲਗੈ ਹਰਿ ਨਾਹੁ ਨ ਜਿੰਨਾ ਪਾਸਿ ॥',
    barahMahaOpeningTranslit: 'Aasaarh tapandaa tis lagai Har naahu na jinnaa paas.',
  },
  {
    seasonEn: 'Monsoon Rains (Barkha)',
    seasonPa: 'ਬਰਖਾ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 134',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੪',
    barahMahaOpeningPa: 'ਸਾਵਣਿ ਸਰਸੀ ਕਾਮਣੀ ਚਰਨ ਕਮਲ ਸਿਉ ਪਿਆਰੁ ॥',
    barahMahaOpeningTranslit: 'Saavan sarsee kaamnee charan kamal sio piaar.',
  },
  {
    seasonEn: 'Late Monsoon Humidity',
    seasonPa: 'ਭਾਦੋਂ ਵਰਖਾ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 134',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੪',
    barahMahaOpeningPa: 'ਭਾਦੁਇ ਭਰਮਿ ਭੁਲਾਣੀਆ ਦੂਜੈ ਲਗਾ ਹੇਤੁ ॥',
    barahMahaOpeningTranslit: 'Bhaadui bharam bhulaaneeaa doojai lagaa het.',
  },
  {
    seasonEn: 'Early Autumn (Sarat)',
    seasonPa: 'ਸਰਦ ਰੁੱਤ ਦਾ ਆਰੰਭ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 134',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੪',
    barahMahaOpeningPa: 'ਅਸੁਨਿ ਪ੍ਰੇਮ ਉਮਾਹੜਾ ਕਿਉ ਮਿਲੀਐ ਹਰਿ ਜਾਇ ॥',
    barahMahaOpeningTranslit: 'Asun prem umaahraa kio mileeai Har jaae.',
  },
  {
    seasonEn: 'Clear Autumn Skies',
    seasonPa: 'ਨਿਰਮਲ ਸਰਦ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 135',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੫',
    barahMahaOpeningPa: 'ਕਤਿਕਿ ਕਰਮ ਕਮਾਵਣੇ ਦੋਸੁ ਨ ਕਾਹੂ ਜੋਗੁ ॥',
    barahMahaOpeningTranslit: 'Katik karam kamaavane dos na kaahoo jog.',
  },
  {
    seasonEn: 'Crisp Pre-Winter (Himkar)',
    seasonPa: 'ਹਿਮਕਰ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 135',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੫',
    barahMahaOpeningPa: 'ਮੰਘਿਰਿ ਮਾਹਿ ਸੋਹੰਦੀਆ ਹਰਿ ਪਿਰ ਸੰਗਿ ਬੈਠੜੀਆਹ ॥',
    barahMahaOpeningTranslit: 'Manghir maah sohandeeaa Har pir sang baithreeaah.',
  },
  {
    seasonEn: 'Deep Winter Frost (Sisir)',
    seasonPa: 'ਕੜਾਕੇ ਦੀ ਸਰਦੀ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 135',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੫',
    barahMahaOpeningPa: 'ਪੋਖਿ ਤੁਖਾਰੁ ਨ ਵਿਆਪਈ ਕੰਠਿ ਮਿਲਿਆ ਹਰਿ ਨਾਹੁ ॥',
    barahMahaOpeningTranslit: 'Pokh tukhaar na viaapaee kanth miliaa Har naahu.',
  },
  {
    seasonEn: 'Late Winter Dawn',
    seasonPa: 'ਮਾਘ ਸੀਤ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 135',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੫',
    barahMahaOpeningPa: 'ਮਾਘਿ ਮਜਨੁ ਸੰਗਿ ਸਾਧੂਆ ਧੂੜੀ ਕਰਿ ਇਸਨਾਨੁ ॥',
    barahMahaOpeningTranslit: 'Maagh majan sang saadhooaa dhooree kar isnaan.',
  },
  {
    seasonEn: 'Awakening Spring',
    seasonPa: 'ਫੱਗਣ ਬਹਾਰ ਰੁੱਤ',
    barahMahaRefEn: 'Barah Maha Majh · SGGS Ang 136',
    barahMahaRefPa: 'ਬਾਰਹ ਮਾਹਾ ਮਾਂਝ · ਸ੍ਰੀ ਗੁਰੂ ਗ੍ਰੰਥ ਸਾਹਿਬ ਜੀ ਅੰਗ ੧੩੬',
    barahMahaOpeningPa: 'ਫਲਗੁਣਿ ਅਨੰਦ ਉਪਾਰਜਨਾ ਹਰਿ ਸਜਣ ਪ੍ਰਗਟੇ ਆਇ ॥',
    barahMahaOpeningTranslit: 'Phalgun anand upaarjanaa Har sajan pragate aae.',
  },
] as const;

export function getBikramiMonthProse(monthId: number): BikramiMonthProse {
  const normalized = ((monthId - 1) % 12 + 12) % 12;
  return BIKRAMI_MONTH_PROSE[normalized];
}
